// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract EGovernance {
    struct Record {
        uint256 id;
        string cid;
        uint256 creationTimestamp;
        address issuer;
        bool exists;
        bool revoked;
    }

    address public administrator;
    uint256 public nextRecordId = 1;

    mapping(address => bool) private authorizedPeople;
    mapping(address => bool) private hasBeenAuthorized;
    mapping(uint256 => Record) private records;

    address[] private authorizedPeopleList;
    uint256[] private recordIds;
    uint256[] private revokedRecordIds;

    event AuthorizedPersonAdded(address indexed person);
    event AuthorizedPersonRemoved(address indexed person);
    event RecordCreated(uint256 indexed recordId, string cid, address indexed createdBy);
    event RecordRevoked(uint256 indexed recordId, address indexed revokedBy);

    modifier onlyAdministrator() {
        require(msg.sender == administrator, "Only administrator can call this");
        _;
    }

    modifier onlyAuthorized() {
        require(authorizedPeople[msg.sender], "Caller is not authorized");
        _;
    }

    modifier recordExists(uint256 recordId) {
        require(records[recordId].exists, "Record does not exist");
        _;
    }

    constructor() {
        administrator = msg.sender;
        authorizedPeople[msg.sender] = true;
        hasBeenAuthorized[msg.sender] = true;
        authorizedPeopleList.push(msg.sender);
        emit AuthorizedPersonAdded(msg.sender);
    }

    function addAuthorizedPerson(address person) external onlyAdministrator {
        require(person != address(0), "Invalid address");
        require(!authorizedPeople[person], "Person already authorized");

        authorizedPeople[person] = true;
        if (!hasBeenAuthorized[person]) {
            hasBeenAuthorized[person] = true;
            authorizedPeopleList.push(person);
        }

        emit AuthorizedPersonAdded(person);
    }

    function removeAuthorizedPerson(address person) external onlyAdministrator {
        require(person != administrator, "Administrator must remain authorized");
        require(authorizedPeople[person], "Person is not authorized");

        authorizedPeople[person] = false;

        emit AuthorizedPersonRemoved(person);
    }

    function createRecord(string calldata cid) external onlyAuthorized returns (uint256) {
        uint256 recordId = nextRecordId;
        require(bytes(cid).length != 0, "CID is required");

        records[recordId] = Record({
            id: recordId,
            cid: cid,
            creationTimestamp: block.timestamp,
            issuer: msg.sender,
            exists: true,
            revoked: false
        });

        recordIds.push(recordId);
        nextRecordId++;

        emit RecordCreated(recordId, cid, msg.sender);
        return recordId;
    }

    function revokeRecord(uint256 recordId) external onlyAuthorized recordExists(recordId) {
        Record storage record = records[recordId];
        require(!record.revoked, "Record already revoked");

        record.revoked = true;
        revokedRecordIds.push(recordId);
        emit RecordRevoked(recordId, msg.sender);
    }

    function isAuthorizedPerson(address person) external view returns (bool) {
        return authorizedPeople[person];
    }

    function verifyRecord(uint256 recordId) external view recordExists(recordId) returns (bool) {
        return !records[recordId].revoked;
    }

    function getRecord(uint256 recordId) external view recordExists(recordId) returns (Record memory) {
        return records[recordId];
    }

    function getAuthorizedPeople() external view returns (address[] memory) {
        uint256 activeCount = 0;

        for (uint256 i = 0; i < authorizedPeopleList.length; i++) {
            if (authorizedPeople[authorizedPeopleList[i]]) {
                activeCount++;
            }
        }

        address[] memory activePeople = new address[](activeCount);
        uint256 index = 0;

        for (uint256 i = 0; i < authorizedPeopleList.length; i++) {
            address person = authorizedPeopleList[i];
            if (authorizedPeople[person]) {
                activePeople[index] = person;
                index++;
            }
        }

        return activePeople;
    }
    function getRevokedRecordIds() external view returns (uint256[] memory) {
        return revokedRecordIds;
    }

    function getAllRecordIds() external view returns (uint256[] memory) {
        return recordIds;
    }
}
