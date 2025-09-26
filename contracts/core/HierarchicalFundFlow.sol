// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title HierarchicalFundFlow
 * @dev Manages hierarchical fund distribution from central to local levels
 */
contract HierarchicalFundFlow is Initializable, AccessControlUpgradeable, ReentrancyGuardUpgradeable {
    using Counters for Counters.Counter;
    
    bytes32 public constant CENTRAL_MINISTRY_ROLE = keccak256("CENTRAL_MINISTRY_ROLE");
    bytes32 public constant STATE_GOVT_ROLE = keccak256("STATE_GOVT_ROLE");
    bytes32 public constant DISTRICT_ROLE = keccak256("DISTRICT_ROLE");
    bytes32 public constant INSTITUTION_ROLE = keccak256("INSTITUTION_ROLE");
    bytes32 public constant APPROVER_ROLE = keccak256("APPROVER_ROLE");
    
    enum TransferStatus { INITIATED, PENDING_APPROVAL, APPROVED, COMPLETED, REJECTED, CANCELLED }
    enum EntityLevel { CENTRAL, STATE, DISTRICT, INSTITUTION }
    
    struct Entity {
        address entityAddress;
        string name;
        EntityLevel level;
        address parentEntity;
        bool isActive;
        uint256 totalReceived;
        uint256 totalDistributed;
        uint256 currentBalance;
    }
    
    struct FundTransfer {
        uint256 id;
        address from;
        address to;
        uint256 amount;
        string purpose;
        string category; // education, healthcare, infrastructure, etc.
        TransferStatus status;
        uint256 initiatedAt;
        uint256 approvedAt;
        uint256 completedAt;
        address[] requiredApprovers;
        mapping(address => bool) approvals;
        mapping(address => string) approvalNotes;
        string documentsHash; // IPFS hash for supporting documents
        uint256 utilizationDeadline;
    }
    
    struct UtilizationReport {
        uint256 transferId;
        uint256 utilizedAmount;
        string purpose;
        string evidenceHash; // IPFS hash for utilization evidence
        uint256 reportedAt;
        bool verified;
        address verifier;
    }
    
    Counters.Counter private _transferIds;
    Counters.Counter private _reportIds;
    
    mapping(address => Entity) public entities;
    mapping(uint256 => FundTransfer) public transfers;
    mapping(uint256 => UtilizationReport[]) public utilizationReports;
    mapping(address => uint256[]) public entityTransfers;
    mapping(string => uint256) public categoryAllocations;
    
    // Compliance and audit mappings
    mapping(address => uint256) public pendingApprovals;
    mapping(address => uint256[]) public approverQueue;
    
    event EntityRegistered(
        address indexed entity,
        string name,
        EntityLevel level,
        address indexed parent
    );
    
    event TransferInitiated(
        uint256 indexed transferId,
        address indexed from,
        address indexed to,
        uint256 amount,
        string purpose
    );
    
    event TransferApproved(
        uint256 indexed transferId,
        address indexed approver,
        string notes
    );
    
    event TransferCompleted(
        uint256 indexed transferId,
        uint256 completedAt
    );
    
    event UtilizationReported(
        uint256 indexed transferId,
        uint256 indexed reportId,
        uint256 utilizedAmount,
        address reporter
    );
    
    event ComplianceAlert(
        uint256 indexed transferId,
        string alertType,
        string message
    );
    
    modifier onlyRegisteredEntity() {
        require(entities[msg.sender].isActive, "Entity not registered or inactive");
        _;
    }
    
    modifier validTransfer(uint256 _transferId) {
        require(_transferId > 0 && _transferId <= _transferIds.current(), "Invalid transfer ID");
        _;
    }
    
    modifier onlyTransferParticipant(uint256 _transferId) {
        FundTransfer storage transfer = transfers[_transferId];
        require(
            transfer.from == msg.sender || transfer.to == msg.sender,
            "Not transfer participant"
        );
        _;
    }
    
    function initialize() public initializer {
        __AccessControl_init();
        __ReentrancyGuard_init();
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
        _grantRole(CENTRAL_MINISTRY_ROLE, msg.sender);
        _grantRole(APPROVER_ROLE, msg.sender);
    }
    
    /**
     * @dev Register a new entity in the hierarchy
     */
    function registerEntity(
        address _entityAddress,
        string memory _name,
        EntityLevel _level,
        address _parentEntity
    ) external onlyRole(DEFAULT_ADMIN_ROLE) {
        require(_entityAddress != address(0), "Invalid entity address");
        require(bytes(_name).length > 0, "Name cannot be empty");
        require(!entities[_entityAddress].isActive, "Entity already registered");
        
        // Validate hierarchy
        if (_level != EntityLevel.CENTRAL) {
            require(entities[_parentEntity].isActive, "Parent entity not registered");
            require(uint8(entities[_parentEntity].level) < uint8(_level), "Invalid hierarchy");
        }
        
        entities[_entityAddress] = Entity({
            entityAddress: _entityAddress,
            name: _name,
            level: _level,
            parentEntity: _parentEntity,
            isActive: true,
            totalReceived: 0,
            totalDistributed: 0,
            currentBalance: 0
        });
        
        // Grant appropriate role
        if (_level == EntityLevel.CENTRAL) {
            _grantRole(CENTRAL_MINISTRY_ROLE, _entityAddress);
        } else if (_level == EntityLevel.STATE) {
            _grantRole(STATE_GOVT_ROLE, _entityAddress);
        } else if (_level == EntityLevel.DISTRICT) {
            _grantRole(DISTRICT_ROLE, _entityAddress);
        } else if (_level == EntityLevel.INSTITUTION) {
            _grantRole(INSTITUTION_ROLE, _entityAddress);
        }
        
        emit EntityRegistered(_entityAddress, _name, _level, _parentEntity);
    }
    
    /**
     * @dev Initiate a fund transfer
     */
    function initiateTransfer(
        address _to,
        uint256 _amount,
        string memory _purpose,
        string memory _category,
        address[] memory _requiredApprovers,
        string memory _documentsHash,
        uint256 _utilizationDeadline
    ) external onlyRegisteredEntity nonReentrant returns (uint256) {
        require(_to != address(0), "Invalid recipient");
        require(_amount > 0, "Amount must be greater than 0");
        require(entities[_to].isActive, "Recipient not registered");
        require(bytes(_purpose).length > 0, "Purpose cannot be empty");
        require(_utilizationDeadline > block.timestamp, "Invalid utilization deadline");
        
        // Validate hierarchy - can only transfer to direct children or same level
        Entity memory fromEntity = entities[msg.sender];
        Entity memory toEntity = entities[_to];
        
        require(
            toEntity.parentEntity == msg.sender || // Direct child
            (toEntity.level == fromEntity.level && toEntity.parentEntity == fromEntity.parentEntity), // Same level, same parent
            "Invalid transfer hierarchy"
        );
        
        // Check balance (simplified - in production, integrate with actual balance tracking)
        require(fromEntity.currentBalance >= _amount, "Insufficient balance");
        
        _transferIds.increment();
        uint256 transferId = _transferIds.current();
        
        FundTransfer storage transfer = transfers[transferId];
        transfer.id = transferId;
        transfer.from = msg.sender;
        transfer.to = _to;
        transfer.amount = _amount;
        transfer.purpose = _purpose;
        transfer.category = _category;
        transfer.status = _requiredApprovers.length > 0 ? TransferStatus.PENDING_APPROVAL : TransferStatus.APPROVED;
        transfer.initiatedAt = block.timestamp;
        transfer.requiredApprovers = _requiredApprovers;
        transfer.documentsHash = _documentsHash;
        transfer.utilizationDeadline = _utilizationDeadline;
        
        entityTransfers[msg.sender].push(transferId);
        entityTransfers[_to].push(transferId);
        categoryAllocations[_category] += _amount;
        
        // Add to approver queues
        for (uint256 i = 0; i < _requiredApprovers.length; i++) {
            approverQueue[_requiredApprovers[i]].push(transferId);
            pendingApprovals[_requiredApprovers[i]]++;
        }
        
        emit TransferInitiated(transferId, msg.sender, _to, _amount, _purpose);
        
        // Auto-complete if no approvals required
        if (_requiredApprovers.length == 0) {
            _completeTransfer(transferId);
        }
        
        return transferId;
    }
    
    /**
     * @dev Approve a pending transfer
     */
    function approveTransfer(
        uint256 _transferId,
        string memory _notes
    ) external onlyRole(APPROVER_ROLE) validTransfer(_transferId) {
        FundTransfer storage transfer = transfers[_transferId];
        require(transfer.status == TransferStatus.PENDING_APPROVAL, "Transfer not pending approval");
        require(!transfer.approvals[msg.sender], "Already approved");
        
        // Check if approver is in required approvers list
        bool isRequiredApprover = false;
        for (uint256 i = 0; i < transfer.requiredApprovers.length; i++) {
            if (transfer.requiredApprovers[i] == msg.sender) {
                isRequiredApprover = true;
                break;
            }
        }
        require(isRequiredApprover, "Not a required approver");
        
        transfer.approvals[msg.sender] = true;
        transfer.approvalNotes[msg.sender] = _notes;
        pendingApprovals[msg.sender]--;
        
        emit TransferApproved(_transferId, msg.sender, _notes);
        
        // Check if all approvals received
        bool allApproved = true;
        for (uint256 i = 0; i < transfer.requiredApprovers.length; i++) {
            if (!transfer.approvals[transfer.requiredApprovers[i]]) {
                allApproved = false;
                break;
            }
        }
        
        if (allApproved) {
            transfer.status = TransferStatus.APPROVED;
            transfer.approvedAt = block.timestamp;
            _completeTransfer(_transferId);
        }
    }
    
    /**
     * @dev Complete an approved transfer
     */
    function _completeTransfer(uint256 _transferId) internal {
        FundTransfer storage transfer = transfers[_transferId];
        require(transfer.status == TransferStatus.APPROVED, "Transfer not approved");
        
        // Update entity balances
        entities[transfer.from].currentBalance -= transfer.amount;
        entities[transfer.from].totalDistributed += transfer.amount;
        entities[transfer.to].currentBalance += transfer.amount;
        entities[transfer.to].totalReceived += transfer.amount;
        
        transfer.status = TransferStatus.COMPLETED;
        transfer.completedAt = block.timestamp;
        
        emit TransferCompleted(_transferId, block.timestamp);
        
        // Check for compliance alerts
        _checkCompliance(_transferId);
    }
    
    /**
     * @dev Report fund utilization
     */
    function reportUtilization(
        uint256 _transferId,
        uint256 _utilizedAmount,
        string memory _purpose,
        string memory _evidenceHash
    ) external validTransfer(_transferId) onlyTransferParticipant(_transferId) {
        FundTransfer storage transfer = transfers[_transferId];
        require(transfer.status == TransferStatus.COMPLETED, "Transfer not completed");
        require(_utilizedAmount > 0, "Utilized amount must be greater than 0");
        
        // Calculate total already reported
        uint256 totalReported = 0;
        UtilizationReport[] storage reports = utilizationReports[_transferId];
        for (uint256 i = 0; i < reports.length; i++) {
            totalReported += reports[i].utilizedAmount;
        }
        
        require(totalReported + _utilizedAmount <= transfer.amount, "Exceeds transfer amount");
        
        _reportIds.increment();
        uint256 reportId = _reportIds.current();
        
        reports.push(UtilizationReport({
            transferId: _transferId,
            utilizedAmount: _utilizedAmount,
            purpose: _purpose,
            evidenceHash: _evidenceHash,
            reportedAt: block.timestamp,
            verified: false,
            verifier: address(0)
        }));
        
        emit UtilizationReported(_transferId, reportId, _utilizedAmount, msg.sender);
    }
    
    /**
     * @dev Check compliance and generate alerts
     */
    function _checkCompliance(uint256 _transferId) internal {
        FundTransfer storage transfer = transfers[_transferId];
        
        // Check utilization deadline
        if (block.timestamp > transfer.utilizationDeadline) {
            emit ComplianceAlert(_transferId, "DEADLINE_EXCEEDED", "Utilization deadline exceeded");
        }
        
        // Check for unusual patterns (simplified)
        if (transfer.amount > 10000000 * 10**18) { // Large amount threshold
            emit ComplianceAlert(_transferId, "LARGE_AMOUNT", "Large amount transfer requires additional scrutiny");
        }
    }
    
    /**
     * @dev Get transfer details
     */
    function getTransfer(uint256 _transferId) external view validTransfer(_transferId) returns (
        uint256 id,
        address from,
        address to,
        uint256 amount,
        string memory purpose,
        TransferStatus status,
        uint256 initiatedAt,
        uint256 completedAt
    ) {
        FundTransfer storage transfer = transfers[_transferId];
        return (
            transfer.id,
            transfer.from,
            transfer.to,
            transfer.amount,
            transfer.purpose,
            transfer.status,
            transfer.initiatedAt,
            transfer.completedAt
        );
    }
    
    /**
     * @dev Get entity transfers
     */
    function getEntityTransfers(address _entity) external view returns (uint256[] memory) {
        return entityTransfers[_entity];
    }
    
    /**
     * @dev Get utilization reports for a transfer
     */
    function getUtilizationReports(uint256 _transferId) external view validTransfer(_transferId) returns (UtilizationReport[] memory) {
        return utilizationReports[_transferId];
    }
    
    /**
     * @dev Get pending approvals for an approver
     */
    function getPendingApprovals(address _approver) external view returns (uint256[] memory) {
        return approverQueue[_approver];
    }
}