// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/PausableUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";

/**
 * @title FundRegistry
 * @dev Central registry for all government funds with role-based access control
 */
contract FundRegistry is Initializable, AccessControlUpgradeable, ReentrancyGuardUpgradeable, PausableUpgradeable {
    bytes32 public constant MINISTRY_ROLE = keccak256("MINISTRY_ROLE");
    bytes32 public constant AUDITOR_ROLE = keccak256("AUDITOR_ROLE");
    
    enum FundStatus { CREATED, ACTIVE, ALLOCATED, COMPLETED, SUSPENDED }
    
    struct Fund {
        uint256 id;
        string name;
        string purpose;
        uint256 totalAmount;
        uint256 allocatedAmount;
        uint256 utilizedAmount;
        address ministry;
        FundStatus status;
        uint256 createdAt;
        uint256 deadline;
        string ipfsHash; // Additional documentation
    }
    
    struct Allocation {
        uint256 fundId;
        address recipient;
        uint256 amount;
        string purpose;
        uint256 timestamp;
        bool approved;
        address approver;
    }
    
    mapping(uint256 => Fund) public funds;
    mapping(uint256 => Allocation[]) public fundAllocations;
    mapping(address => uint256[]) public ministryFunds;
    mapping(address => uint256) public totalAllocated;
    
    uint256 public nextFundId;
    uint256 public totalFundsCreated;
    uint256 public totalAmountManaged;
    
    event FundCreated(
        uint256 indexed fundId,
        address indexed ministry,
        string name,
        uint256 amount
    );
    
    event FundAllocated(
        uint256 indexed fundId,
        address indexed recipient,
        uint256 amount,
        address indexed approver
    );
    
    event FundUtilized(
        uint256 indexed fundId,
        uint256 amount,
        string purpose
    );
    
    event FundStatusChanged(
        uint256 indexed fundId,
        FundStatus oldStatus,
        FundStatus newStatus
    );
    
    modifier onlyMinistry() {
        require(hasRole(MINISTRY_ROLE, msg.sender), "Not authorized ministry");
        _;
    }
    
    modifier validFund(uint256 _fundId) {
        require(_fundId > 0 && _fundId < nextFundId, "Invalid fund ID");
        _;
    }
    
    function initialize() public initializer {
        __AccessControl_init();
        __ReentrancyGuard_init();
        __Pausable_init();
        nextFundId = 1;
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(MINISTRY_ROLE, msg.sender);
    }
    
    /**
     * @dev Create a new government fund
     */
    function createFund(
        string memory _name,
        string memory _purpose,
        uint256 _amount,
        uint256 _deadline,
        string memory _ipfsHash
    ) external onlyMinistry whenNotPaused returns (uint256) {
        require(_amount > 0, "Amount must be greater than 0");
        require(_deadline > block.timestamp, "Deadline must be in future");
        require(bytes(_name).length > 0, "Name cannot be empty");
        
        uint256 fundId = nextFundId++;
        
        funds[fundId] = Fund({
            id: fundId,
            name: _name,
            purpose: _purpose,
            totalAmount: _amount,
            allocatedAmount: 0,
            utilizedAmount: 0,
            ministry: msg.sender,
            status: FundStatus.CREATED,
            createdAt: block.timestamp,
            deadline: _deadline,
            ipfsHash: _ipfsHash
        });
        
        ministryFunds[msg.sender].push(fundId);
        totalFundsCreated++;
        totalAmountManaged += _amount;
        
        emit FundCreated(fundId, msg.sender, _name, _amount);
        return fundId;
    }
    
    /**
     * @dev Allocate funds to a recipient
     */
    function allocateFund(
        uint256 _fundId,
        address _recipient,
        uint256 _amount,
        string memory _purpose
    ) external onlyMinistry validFund(_fundId) nonReentrant whenNotPaused {
        Fund storage fund = funds[_fundId];
        require(fund.ministry == msg.sender, "Not fund owner");
        require(fund.status == FundStatus.CREATED || fund.status == FundStatus.ACTIVE, "Invalid fund status");
        require(fund.allocatedAmount + _amount <= fund.totalAmount, "Insufficient fund balance");
        require(_recipient != address(0), "Invalid recipient");
        
        fund.allocatedAmount += _amount;
        totalAllocated[_recipient] += _amount;
        
        fundAllocations[_fundId].push(Allocation({
            fundId: _fundId,
            recipient: _recipient,
            amount: _amount,
            purpose: _purpose,
            timestamp: block.timestamp,
            approved: true,
            approver: msg.sender
        }));
        
        if (fund.status == FundStatus.CREATED) {
            fund.status = FundStatus.ACTIVE;
        }
        
        emit FundAllocated(_fundId, _recipient, _amount, msg.sender);
    }
    
    /**
     * @dev Record fund utilization
     */
    function recordUtilization(
        uint256 _fundId,
        uint256 _amount,
        string memory _purpose
    ) external validFund(_fundId) whenNotPaused {
        Fund storage fund = funds[_fundId];
        require(fund.utilizedAmount + _amount <= fund.allocatedAmount, "Exceeds allocated amount");
        
        fund.utilizedAmount += _amount;
        
        emit FundUtilized(_fundId, _amount, _purpose);
    }
    
    /**
     * @dev Get fund details
     */
    function getFund(uint256 _fundId) external view validFund(_fundId) returns (Fund memory) {
        return funds[_fundId];
    }
    
    /**
     * @dev Get fund allocations
     */
    function getFundAllocations(uint256 _fundId) external view validFund(_fundId) returns (Allocation[] memory) {
        return fundAllocations[_fundId];
    }
    
    /**
     * @dev Get ministry funds
     */
    function getMinistryFunds(address _ministry) external view returns (uint256[] memory) {
        return ministryFunds[_ministry];
    }
    
    /**
     * @dev Emergency pause function
     */
    function pause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _pause();
    }
    
    /**
     * @dev Unpause function
     */
    function unpause() external onlyRole(DEFAULT_ADMIN_ROLE) {
        _unpause();
    }
}