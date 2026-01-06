const express = require('express');
const router = express.Router();

const authRoutes = require('./authRoutes');
const indexRoutes = require('./indexRoutes');
const auctionRoutes = require('./auctionRoutes');
const dashboardRoutes = require('./dashboardRoutes');

router.use('/', indexRoutes);

router.use('/auth', authRoutes);

router.use('/auctions', auctionRoutes);

router.use('/', dashboardRoutes);

module.exports = router;
