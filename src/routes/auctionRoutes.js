const express = require('express');
const router = express.Router();

const auctionController = require('../controllers/auctionController');
const { requireAuth } = require('../controllers/authController');
const { auctionValidation, objectIdValidation, bidValidation } = require('../middleware/validation');

router.get('/', auctionController.getAuctions);

router.get('/my-auctions', requireAuth, auctionController.getMyAuctions);
router.get('/my-bids', requireAuth, auctionController.getMyBids);

router.get('/create', requireAuth, auctionController.getCreateAuctionForm);

router.post('/', requireAuth, auctionValidation, auctionController.createAuction);
router.post('/:id/bid', requireAuth, objectIdValidation('id'), bidValidation(), auctionController.placeBid);
router.delete('/:id', requireAuth, objectIdValidation('id'), auctionController.deleteAuction);

router.get('/:id', objectIdValidation('id'), auctionController.getAuctionDetail);

module.exports = router;
