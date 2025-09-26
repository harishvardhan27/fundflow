const { ethers } = require('ethers');
const logger = require('./logger');

// Contract ABIs (simplified for core functions)
const FUND_REGISTRY_ABI = [
  "function createFund(string memory _name, string memory _purpose, uint256 _amount, uint256 _deadline, string memory _ipfsHash) external returns (uint256)",
  "function allocateFund(uint256 _fundId, address _recipient, uint256 _amount, string memory _purpose) external",
  "function getFund(uint256 _fundId) external view returns (tuple(uint256 id, string name, string purpose, uint256 totalAmount, uint256 allocatedAmount, uint256 utilizedAmount, address ministry, uint8 status, uint256 createdAt, uint256 deadline, string ipfsHash))",
  "event FundCreated(uint256 indexed fundId, address indexed ministry, string name, uint256 amount)"
];

const TENDER_CONTRACT_ABI = [
  "function publishTender(string memory _title, string memory _description, uint256 _estimatedBudget, uint256 _biddingDeadline, uint256 _completionDeadline, string memory _documentsHash, string[] memory _eligibilityCriteria, uint256 _minimumScore) external returns (uint256)",
  "function submitBid(uint256 _tenderId, uint256 _quotedAmount, string memory _proposalHash) external returns (uint256)",
  "function getTender(uint256 _tenderId) external view returns (tuple(uint256 id, string title, string description, uint256 estimatedBudget, uint256 publishDate, uint256 biddingDeadline, uint256 completionDeadline, address department, uint8 status, address winner, uint256 winningAmount, string documentsHash, string[] eligibilityCriteria, uint256 minimumScore))"
];

const HIERARCHICAL_FUND_FLOW_ABI = [
  "function initiateTransfer(address _to, uint256 _amount, string memory _purpose, string memory _category, address[] memory _requiredApprovers, string memory _documentsHash, uint256 _utilizationDeadline) external returns (uint256)",
  "function approveTransfer(uint256 _transferId, string memory _notes) external",
  "function getTransfer(uint256 _transferId) external view returns (uint256 id, address from, address to, uint256 amount, string purpose, uint8 status, uint256 initiatedAt, uint256 completedAt)"
];

class BlockchainService {
  constructor() {
    this.provider = new ethers.JsonRpcProvider(process.env.POLYGON_RPC_URL);
    this.wallet = new ethers.Wallet(process.env.PRIVATE_KEY, this.provider);
    
    // Load contract addresses
    const contractAddresses = require('../../deployed-contracts.json');
    
    this.fundRegistry = new ethers.Contract(
      contractAddresses.fundRegistry,
      FUND_REGISTRY_ABI,
      this.wallet
    );
    
    this.tenderContract = new ethers.Contract(
      contractAddresses.tenderContract,
      TENDER_CONTRACT_ABI,
      this.wallet
    );
    
    this.hierarchicalFundFlow = new ethers.Contract(
      contractAddresses.hierarchicalFundFlow,
      HIERARCHICAL_FUND_FLOW_ABI,
      this.wallet
    );
  }

  async createFund(name, purpose, amount, deadline, ipfsHash) {
    try {
      const tx = await this.fundRegistry.createFund(name, purpose, amount, deadline, ipfsHash);
      const receipt = await tx.wait();
      
      const event = receipt.logs.find(log => log.topics[0] === ethers.id("FundCreated(uint256,address,string,uint256)"));
      const fundId = ethers.AbiCoder.defaultAbiCoder().decode(['uint256'], event.topics[1])[0];
      
      return { fundId: fundId.toString(), transactionHash: tx.hash, blockNumber: receipt.blockNumber };
    } catch (error) {
      logger.error('Blockchain createFund error:', error);
      throw error;
    }
  }

  async getFund(fundId) {
    try {
      const fund = await this.fundRegistry.getFund(fundId);
      return {
        id: fund.id.toString(),
        name: fund.name,
        purpose: fund.purpose,
        totalAmount: fund.totalAmount.toString(),
        allocatedAmount: fund.allocatedAmount.toString(),
        utilizedAmount: fund.utilizedAmount.toString(),
        ministry: fund.ministry,
        status: fund.status,
        createdAt: new Date(Number(fund.createdAt) * 1000).toISOString(),
        deadline: new Date(Number(fund.deadline) * 1000).toISOString(),
        ipfsHash: fund.ipfsHash
      };
    } catch (error) {
      logger.error('Blockchain getFund error:', error);
      throw error;
    }
  }

  async publishTender(title, description, budget, biddingDeadline, completionDeadline, documentsHash, eligibilityCriteria, minimumScore) {
    try {
      const tx = await this.tenderContract.publishTender(
        title, description, budget, biddingDeadline, completionDeadline, 
        documentsHash, eligibilityCriteria, minimumScore
      );
      const receipt = await tx.wait();
      return { transactionHash: tx.hash, blockNumber: receipt.blockNumber };
    } catch (error) {
      logger.error('Blockchain publishTender error:', error);
      throw error;
    }
  }

  async initiateTransfer(to, amount, purpose, category, requiredApprovers, documentsHash, utilizationDeadline) {
    try {
      const tx = await this.hierarchicalFundFlow.initiateTransfer(
        to, amount, purpose, category, requiredApprovers, documentsHash, utilizationDeadline
      );
      const receipt = await tx.wait();
      return { transactionHash: tx.hash, blockNumber: receipt.blockNumber };
    } catch (error) {
      logger.error('Blockchain initiateTransfer error:', error);
      throw error;
    }
  }
}

module.exports = new BlockchainService();