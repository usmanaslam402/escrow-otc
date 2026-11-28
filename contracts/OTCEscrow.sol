// SPDX-License-Identifier: MIT
pragma solidity ^0.8.20;

interface IERC20 {
    function transfer(address to, uint256 amount) external returns (bool);
    function transferFrom(address from, address to, uint256 amount) external returns (bool);
}

/// @notice Peer-to-peer token swap with escrow. A maker locks tokens, a taker fills the
/// whole deal in one transaction, and the maker can cancel or reclaim after expiry.
/// Educational code, not audited.
contract OTCEscrow {
    struct Deal {
        address maker;
        address taker;      // address(0) means anyone may fill
        IERC20 sellToken;
        uint256 sellAmount;
        IERC20 buyToken;
        uint256 buyAmount;
        uint64 expiry;
        bool open;
    }

    Deal[] public deals;
    bool private locked;

    event Created(uint256 indexed id, address indexed maker, address taker);
    event Filled(uint256 indexed id, address indexed taker);
    event Cancelled(uint256 indexed id);

    modifier nonReentrant() { require(!locked, "reentrant"); locked = true; _; locked = false; }

    function create(
        IERC20 sellToken, uint256 sellAmount,
        IERC20 buyToken, uint256 buyAmount,
        address taker, uint64 expiry
    ) external nonReentrant returns (uint256 id) {
        require(sellAmount > 0 && buyAmount > 0, "amounts");
        require(address(sellToken) != address(buyToken), "same token");
        require(expiry > block.timestamp, "expiry");
        require(sellToken.transferFrom(msg.sender, address(this), sellAmount), "lock failed");
        deals.push(Deal(msg.sender, taker, sellToken, sellAmount, buyToken, buyAmount, expiry, true));
        id = deals.length - 1;
        emit Created(id, msg.sender, taker);
    }

    function fill(uint256 id) external nonReentrant {
        Deal storage d = deals[id];
        require(d.open, "closed");
        require(block.timestamp <= d.expiry, "expired");
        require(d.taker == address(0) || d.taker == msg.sender, "not allowed");
        d.open = false;
        require(d.buyToken.transferFrom(msg.sender, d.maker, d.buyAmount), "payment failed");
        require(d.sellToken.transfer(msg.sender, d.sellAmount), "release failed");
        emit Filled(id, msg.sender);
    }

    /// Maker may cancel at any time while the deal is open; the escrow returns their tokens.
    function cancel(uint256 id) external nonReentrant {
        Deal storage d = deals[id];
        require(d.open, "closed");
        require(msg.sender == d.maker, "maker only");
        d.open = false;
        require(d.sellToken.transfer(d.maker, d.sellAmount), "refund failed");
        emit Cancelled(id);
    }

    function count() external view returns (uint256) { return deals.length; }
}
