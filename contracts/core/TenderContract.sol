// SPDX-License-Identifier: MIT
pragma solidity ^0.8.19;

import "@openzeppelin/contracts-upgradeable/access/AccessControlUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/security/ReentrancyGuardUpgradeable.sol";
import "@openzeppelin/contracts-upgradeable/proxy/utils/Initializable.sol";
import "@openzeppelin/contracts/utils/Counters.sol";

/**
 * @title TenderContract
 * @dev Handles transparent tender-based fund allocation with automated bidding
 */
contract TenderContract is Initializable, AccessControlUpgradeable, ReentrancyGuardUpgradeable {
    using Counters for Counters.Counter;
    
    bytes32 public constant DEPARTMENT_ROLE = keccak256("DEPARTMENT_ROLE");
    bytes32 public constant CONTRACTOR_ROLE = keccak256("CONTRACTOR_ROLE");
    bytes32 public constant EVALUATOR_ROLE = keccak256("EVALUATOR_ROLE");
    
    enum TenderStatus { DRAFT, PUBLISHED, BIDDING_OPEN, BIDDING_CLOSED, EVALUATED, AWARDED, COMPLETED, CANCELLED }
    enum BidStatus { SUBMITTED, EVALUATED, ACCEPTED, REJECTED }
    
    struct Tender {
        uint256 id;
        string title;
        string description;
        uint256 estimatedBudget;
        uint256 publishDate;
        uint256 biddingDeadline;
        uint256 completionDeadline;
        address department;
        TenderStatus status;
        address winner;
        uint256 winningAmount;
        string documentsHash; // IPFS hash for tender documents
        string[] eligibilityCriteria;
        uint256 minimumScore;
    }
    
    struct Bid {
        uint256 tenderId;
        address contractor;
        uint256 quotedAmount;
        string proposalHash; // IPFS hash for proposal documents
        uint256 submissionTime;
        BidStatus status;
        uint256 technicalScore;
        uint256 financialScore;
        uint256 totalScore;
        string evaluationNotes;
    }
    
    struct Milestone {
        uint256 id;
        string description;
        uint256 amount;
        uint256 deadline;
        bool completed;
        bool verified;
        string deliverableHash; // IPFS hash
    }
    
    Counters.Counter private _tenderIds;
    Counters.Counter private _bidIds;
    
    mapping(uint256 => Tender) public tenders;
    mapping(uint256 => Bid) public bids;
    mapping(uint256 => uint256[]) public tenderBids; // tenderId => bidIds[]
    mapping(uint256 => Milestone[]) public tenderMilestones;
    mapping(address => uint256[]) public contractorBids;
    mapping(address => uint256[]) public departmentTenders;
    
    event TenderPublished(
        uint256 indexed tenderId,
        address indexed department,
        string title,
        uint256 budget
    );
    
    event BidSubmitted(
        uint256 indexed bidId,
        uint256 indexed tenderId,
        address indexed contractor,
        uint256 amount
    );
    
    event BidEvaluated(
        uint256 indexed bidId,
        uint256 technicalScore,
        uint256 financialScore,
        uint256 totalScore
    );
    
    event TenderAwarded(
        uint256 indexed tenderId,
        address indexed winner,
        uint256 amount
    );
    
    event MilestoneCompleted(
        uint256 indexed tenderId,
        uint256 indexed milestoneId,
        address contractor
    );
    
    modifier onlyDepartment() {
        require(hasRole(DEPARTMENT_ROLE, msg.sender), "Not authorized department");
        _;
    }
    
    modifier onlyContractor() {
        require(hasRole(CONTRACTOR_ROLE, msg.sender), "Not registered contractor");
        _;
    }
    
    modifier onlyEvaluator() {
        require(hasRole(EVALUATOR_ROLE, msg.sender), "Not authorized evaluator");
        _;
    }
    
    modifier validTender(uint256 _tenderId) {
        require(_tenderId > 0 && _tenderId <= _tenderIds.current(), "Invalid tender ID");
        _;
    }
    
    function initialize() public initializer {
        __AccessControl_init();
        __ReentrancyGuard_init();
        _grantRole(DEFAULT_ADMIN_ROLE, msg.sender);
    }
    
    /**
     * @dev Publish a new tender
     */
    function publishTender(
        string memory _title,
        string memory _description,
        uint256 _estimatedBudget,
        uint256 _biddingDeadline,
        uint256 _completionDeadline,
        string memory _documentsHash,
        string[] memory _eligibilityCriteria,
        uint256 _minimumScore
    ) external onlyDepartment returns (uint256) {
        require(bytes(_title).length > 0, "Title cannot be empty");
        require(_estimatedBudget > 0, "Budget must be greater than 0");
        require(_biddingDeadline > block.timestamp, "Bidding deadline must be in future");
        require(_completionDeadline > _biddingDeadline, "Completion deadline must be after bidding");
        
        _tenderIds.increment();
        uint256 tenderId = _tenderIds.current();
        
        tenders[tenderId] = Tender({
            id: tenderId,
            title: _title,
            description: _description,
            estimatedBudget: _estimatedBudget,
            publishDate: block.timestamp,
            biddingDeadline: _biddingDeadline,
            completionDeadline: _completionDeadline,
            department: msg.sender,
            status: TenderStatus.PUBLISHED,
            winner: address(0),
            winningAmount: 0,
            documentsHash: _documentsHash,
            eligibilityCriteria: _eligibilityCriteria,
            minimumScore: _minimumScore
        });
        
        departmentTenders[msg.sender].push(tenderId);
        
        emit TenderPublished(tenderId, msg.sender, _title, _estimatedBudget);
        return tenderId;
    }
    
    /**
     * @dev Submit a bid for a tender
     */
    function submitBid(
        uint256 _tenderId,
        uint256 _quotedAmount,
        string memory _proposalHash
    ) external onlyContractor validTender(_tenderId) nonReentrant returns (uint256) {
        Tender storage tender = tenders[_tenderId];
        require(tender.status == TenderStatus.PUBLISHED, "Tender not open for bidding");
        require(block.timestamp <= tender.biddingDeadline, "Bidding deadline passed");
        require(_quotedAmount > 0, "Quoted amount must be greater than 0");
        require(bytes(_proposalHash).length > 0, "Proposal hash required");
        
        // Check if contractor already submitted a bid
        uint256[] memory contractorBidIds = contractorBids[msg.sender];
        for (uint256 i = 0; i < contractorBidIds.length; i++) {
            require(bids[contractorBidIds[i]].tenderId != _tenderId, "Bid already submitted");
        }
        
        _bidIds.increment();
        uint256 bidId = _bidIds.current();
        
        bids[bidId] = Bid({
            tenderId: _tenderId,
            contractor: msg.sender,
            quotedAmount: _quotedAmount,
            proposalHash: _proposalHash,
            submissionTime: block.timestamp,
            status: BidStatus.SUBMITTED,
            technicalScore: 0,
            financialScore: 0,
            totalScore: 0,
            evaluationNotes: ""
        });
        
        tenderBids[_tenderId].push(bidId);
        contractorBids[msg.sender].push(bidId);
        
        emit BidSubmitted(bidId, _tenderId, msg.sender, _quotedAmount);
        return bidId;
    }
    
    /**
     * @dev Evaluate a bid (only by authorized evaluators)
     */
    function evaluateBid(
        uint256 _bidId,
        uint256 _technicalScore,
        uint256 _financialScore,
        string memory _evaluationNotes
    ) external onlyEvaluator {
        require(_bidId > 0 && _bidId <= _bidIds.current(), "Invalid bid ID");
        require(_technicalScore <= 100 && _financialScore <= 100, "Scores must be <= 100");
        
        Bid storage bid = bids[_bidId];
        require(bid.status == BidStatus.SUBMITTED, "Bid already evaluated");
        
        bid.technicalScore = _technicalScore;
        bid.financialScore = _financialScore;
        bid.totalScore = (_technicalScore + _financialScore) / 2;
        bid.evaluationNotes = _evaluationNotes;
        bid.status = BidStatus.EVALUATED;
        
        emit BidEvaluated(_bidId, _technicalScore, _financialScore, bid.totalScore);
    }
    
    /**
     * @dev Award tender to winning bidder
     */
    function awardTender(uint256 _tenderId) external onlyDepartment validTender(_tenderId) {
        Tender storage tender = tenders[_tenderId];
        require(tender.department == msg.sender, "Not tender owner");
        require(tender.status == TenderStatus.PUBLISHED, "Invalid tender status");
        require(block.timestamp > tender.biddingDeadline, "Bidding still open");
        
        // Find winning bid
        uint256[] memory bidIds = tenderBids[_tenderId];
        require(bidIds.length > 0, "No bids submitted");
        
        uint256 winningBidId = 0;
        uint256 highestScore = 0;
        uint256 lowestAmount = type(uint256).max;
        
        for (uint256 i = 0; i < bidIds.length; i++) {
            Bid storage bid = bids[bidIds[i]];
            if (bid.status == BidStatus.EVALUATED && bid.totalScore >= tender.minimumScore) {
                if (bid.totalScore > highestScore || 
                    (bid.totalScore == highestScore && bid.quotedAmount < lowestAmount)) {
                    winningBidId = bidIds[i];
                    highestScore = bid.totalScore;
                    lowestAmount = bid.quotedAmount;
                }
            }
        }
        
        require(winningBidId > 0, "No qualifying bids found");
        
        Bid storage winningBid = bids[winningBidId];
        winningBid.status = BidStatus.ACCEPTED;
        
        tender.winner = winningBid.contractor;
        tender.winningAmount = winningBid.quotedAmount;
        tender.status = TenderStatus.AWARDED;
        
        // Mark other bids as rejected
        for (uint256 i = 0; i < bidIds.length; i++) {
            if (bidIds[i] != winningBidId && bids[bidIds[i]].status == BidStatus.EVALUATED) {
                bids[bidIds[i]].status = BidStatus.REJECTED;
            }
        }
        
        emit TenderAwarded(_tenderId, tender.winner, tender.winningAmount);
    }
    
    /**
     * @dev Add milestones to awarded tender
     */
    function addMilestones(
        uint256 _tenderId,
        string[] memory _descriptions,
        uint256[] memory _amounts,
        uint256[] memory _deadlines
    ) external onlyDepartment validTender(_tenderId) {
        require(_descriptions.length == _amounts.length && _amounts.length == _deadlines.length, "Array length mismatch");
        
        Tender storage tender = tenders[_tenderId];
        require(tender.department == msg.sender, "Not tender owner");
        require(tender.status == TenderStatus.AWARDED, "Tender not awarded");
        
        for (uint256 i = 0; i < _descriptions.length; i++) {
            tenderMilestones[_tenderId].push(Milestone({
                id: i,
                description: _descriptions[i],
                amount: _amounts[i],
                deadline: _deadlines[i],
                completed: false,
                verified: false,
                deliverableHash: ""
            }));
        }
    }
    
    /**
     * @dev Get tender details
     */
    function getTender(uint256 _tenderId) external view validTender(_tenderId) returns (Tender memory) {
        return tenders[_tenderId];
    }
    
    /**
     * @dev Get tender bids
     */
    function getTenderBids(uint256 _tenderId) external view validTender(_tenderId) returns (uint256[] memory) {
        return tenderBids[_tenderId];
    }
    
    /**
     * @dev Get contractor bids
     */
    function getContractorBids(address _contractor) external view returns (uint256[] memory) {
        return contractorBids[_contractor];
    }
}