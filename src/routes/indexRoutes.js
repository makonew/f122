const express = require('express');
const router = express.Router();
const Auction = require('../models/Auction');
const { getUserProfile } = require('../controllers/auctionController');
const { objectIdValidation } = require('../middleware/validation');

router.get('/', async (req, res) => {
  try {
    const auctions = await Auction.findActiveAuctions()
      .populate('createdBy', 'username email')
      .then(list => list.map(a => a.toObject()));
    
    res.render('pages/home', {
      title: 'Home',
      user: req.user || null,
      error: null,
      success: null,
      auctions: auctions
    });
  } catch (error) {
    console.error('Error fetching auctions:', error);
    res.render('pages/home', {
      title: 'Home',
      user: req.user || null,
      error: 'Failed to load auctions',
      success: null,
      auctions: []
    });
  }
});

router.get('/user/:user_id', objectIdValidation('user_id'), getUserProfile);

module.exports = router;
