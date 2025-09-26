-- FundFlow Database Schema

-- Users table
CREATE TABLE users (
    id SERIAL PRIMARY KEY,
    government_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    role VARCHAR(50) NOT NULL CHECK (role IN ('CENTRAL_MINISTRY', 'DEPARTMENT_HEAD', 'STATE_GOVT', 'DISTRICT', 'INSTITUTION', 'CONTRACTOR', 'AUDITOR')),
    department VARCHAR(255) NOT NULL,
    level VARCHAR(20) NOT NULL CHECK (level IN ('CENTRAL', 'STATE', 'DISTRICT', 'INSTITUTION')),
    password_hash VARCHAR(255) NOT NULL,
    aadhaar_number VARCHAR(12),
    email VARCHAR(255),
    is_active BOOLEAN DEFAULT true,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Funds table
CREATE TABLE funds (
    id SERIAL PRIMARY KEY,
    blockchain_id VARCHAR(50) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    purpose TEXT NOT NULL,
    amount DECIMAL(20,2) NOT NULL,
    allocated_amount DECIMAL(20,2) DEFAULT 0,
    utilized_amount DECIMAL(20,2) DEFAULT 0,
    deadline TIMESTAMP NOT NULL,
    category VARCHAR(100) NOT NULL,
    ministry_id VARCHAR(255) NOT NULL,
    documents_hash VARCHAR(255),
    is_public BOOLEAN DEFAULT true,
    status VARCHAR(20) DEFAULT 'CREATED',
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Fund allocations table
CREATE TABLE fund_allocations (
    id SERIAL PRIMARY KEY,
    fund_id INTEGER REFERENCES funds(id),
    recipient VARCHAR(255) NOT NULL,
    amount DECIMAL(20,2) NOT NULL,
    purpose TEXT NOT NULL,
    allocated_by INTEGER REFERENCES users(id),
    allocated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tenders table
CREATE TABLE tenders (
    id SERIAL PRIMARY KEY,
    blockchain_id VARCHAR(50),
    title VARCHAR(255) NOT NULL,
    description TEXT NOT NULL,
    estimated_budget DECIMAL(20,2) NOT NULL,
    bidding_deadline TIMESTAMP NOT NULL,
    completion_deadline TIMESTAMP NOT NULL,
    department_id VARCHAR(255) NOT NULL,
    documents_hash VARCHAR(255),
    eligibility_criteria JSONB,
    minimum_score INTEGER DEFAULT 70,
    status VARCHAR(20) DEFAULT 'PUBLISHED',
    winner_id INTEGER REFERENCES users(id),
    winning_amount DECIMAL(20,2),
    is_public BOOLEAN DEFAULT true,
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Tender bids table
CREATE TABLE tender_bids (
    id SERIAL PRIMARY KEY,
    tender_id INTEGER REFERENCES tenders(id),
    contractor_id INTEGER REFERENCES users(id),
    quoted_amount DECIMAL(20,2) NOT NULL,
    proposal_hash VARCHAR(255) NOT NULL,
    technical_score INTEGER DEFAULT 0,
    financial_score INTEGER DEFAULT 0,
    total_score DECIMAL(5,2) DEFAULT 0,
    status VARCHAR(20) DEFAULT 'SUBMITTED',
    evaluation_notes TEXT,
    submitted_by INTEGER REFERENCES users(id),
    submitted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Fund transfers table
CREATE TABLE fund_transfers (
    id SERIAL PRIMARY KEY,
    blockchain_id VARCHAR(50),
    from_entity VARCHAR(255) NOT NULL,
    to_entity VARCHAR(255) NOT NULL,
    amount DECIMAL(20,2) NOT NULL,
    purpose TEXT NOT NULL,
    category VARCHAR(100) NOT NULL,
    utilization_deadline TIMESTAMP NOT NULL,
    documents_hash VARCHAR(255),
    status VARCHAR(20) DEFAULT 'INITIATED',
    initiated_by INTEGER REFERENCES users(id),
    approved_by INTEGER REFERENCES users(id),
    initiated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    approved_at TIMESTAMP,
    completed_at TIMESTAMP
);

-- User sessions table
CREATE TABLE user_sessions (
    id SERIAL PRIMARY KEY,
    user_id INTEGER REFERENCES users(id),
    login_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    logout_time TIMESTAMP,
    ip_address INET,
    user_agent TEXT
);

-- Utilization reports table
CREATE TABLE utilization_reports (
    id SERIAL PRIMARY KEY,
    transfer_id INTEGER REFERENCES fund_transfers(id),
    utilized_amount DECIMAL(20,2) NOT NULL,
    purpose TEXT NOT NULL,
    evidence_hash VARCHAR(255),
    reported_by INTEGER REFERENCES users(id),
    verified_by INTEGER REFERENCES users(id),
    is_verified BOOLEAN DEFAULT false,
    reported_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP
);

-- Indexes for performance
CREATE INDEX idx_funds_ministry ON funds(ministry_id);
CREATE INDEX idx_funds_category ON funds(category);
CREATE INDEX idx_funds_created_at ON funds(created_at);
CREATE INDEX idx_transfers_status ON fund_transfers(status);
CREATE INDEX idx_transfers_from_entity ON fund_transfers(from_entity);
CREATE INDEX idx_transfers_to_entity ON fund_transfers(to_entity);
CREATE INDEX idx_tenders_department ON tenders(department_id);
CREATE INDEX idx_tenders_status ON tenders(status);
CREATE INDEX idx_users_government_id ON users(government_id);
CREATE INDEX idx_users_role ON users(role);

-- Triggers for updated_at
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = CURRENT_TIMESTAMP;
    RETURN NEW;
END;
$$ language 'plpgsql';

CREATE TRIGGER update_funds_updated_at BEFORE UPDATE ON funds FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_tenders_updated_at BEFORE UPDATE ON tenders FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();
CREATE TRIGGER update_users_updated_at BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();