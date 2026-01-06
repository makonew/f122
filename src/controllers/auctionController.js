const Auction = require('../models/Auction');
const User = require('../models/User');

exports.getAuctions = async (req, res) => {
  try {
    const { searchTitle, searchPrice, searchTime, sortBy, sortOrder } = req.query;

    const filter = {
      status: 'active',
      endDate: { $gt: new Date() }
    };

    if (searchTitle && searchTitle.trim()) {
      filter.title = { $regex: searchTitle.trim(), $options: 'i' };
      console.log('Title filter applied:', filter.title);
    }

    if (searchPrice && searchPrice.trim()) {
      const price = parseFloat(searchPrice.trim());
      console.log('Parsed price:', price, 'isNaN:', isNaN(price));
      if (!isNaN(price)) {
        filter.currentPrice = { $lte: price };
        console.log('Price filter applied:', filter.currentPrice);
      }
    }

    if (searchTime && searchTime.trim()) {
      const timeInput = searchTime.trim().toLowerCase();
      const now = new Date();
      let maxEndDate;
      
      const hoursMatch = timeInput.match(/(\d+)h/);
      const daysMatch = timeInput.match(/(\d+)d/);
      const minutesMatch = timeInput.match(/(\d+)m/);
      
      if (hoursMatch) {
        maxEndDate = new Date(now.getTime() + parseInt(hoursMatch[1]) * 60 * 60 * 1000);
      } else if (daysMatch) {
        maxEndDate = new Date(now.getTime() + parseInt(daysMatch[1]) * 24 * 60 * 60 * 1000);
      } else if (minutesMatch) {
        maxEndDate = new Date(now.getTime() + parseInt(minutesMatch[1]) * 60 * 1000);
      } else {

        const hoursOnly = parseInt(timeInput);
        if (!isNaN(hoursOnly)) {
          maxEndDate = new Date(now.getTime() + hoursOnly * 60 * 60 * 1000);
        }
      }
      
      if (maxEndDate) {
        filter.endDate = { $lte: maxEndDate };
        console.log('Time filter applied - endDate <=:', maxEndDate);
      }
    }

    let sortOptions = { createdAt: -1 };
    if (sortBy && sortOrder) {
      const validSortFields = ['title', 'currentPrice', 'timeRemaining'];
      const sortField = sortBy.toLowerCase();
      const sortDirection = sortOrder.toLowerCase() === 'asc' ? 1 : -1;

      if (validSortFields.includes(sortField)) {
        if (sortField === 'timeRemaining') {
          sortOptions = { endDate: sortDirection };
        } else {
          sortOptions = { [sortField]: sortDirection };
        }
      }
    }

    const auctions = await Auction.find(filter)
      .populate('createdBy', 'username email')
      .sort(sortOptions);

    const auctionsData = auctions.map(auction => {
      auction.checkAndUpdateStatus();
      return auction.toObject();
    });

    res.render('pages/auctions', {
      title: 'Active Auctions',
      auctions: auctionsData,
      user: res.locals.user,
      isAuthenticated: res.locals.isAuthenticated,
      query: {
        searchTitle: searchTitle || '',
        searchPrice: searchPrice || '',
        searchTime: searchTime || '',
        sortBy: sortBy || '',
        sortOrder: sortOrder || ''
      }
    });
  } catch (error) {
    console.error('Error fetching auctions:', error);
    req.flash('error', 'Failed to load auctions');
    res.status(500).redirect('/');
  }
};

exports.getAuctionDetail = async (req, res) => {
  try {
    const auction = await Auction.findById(req.params.id)
      .populate('createdBy', 'username email')
      .populate('bids.user', 'username email');

    if (!auction) {
      req.flash('error', 'Auction not found');
      return res.status(404).redirect('/auctions');
    }

    auction.checkAndUpdateStatus();
    const auctionData = auction.toObject();

    if (auctionData.bids && auctionData.bids.length > 0) {
      auctionData.bids = auctionData.bids.map(bid => ({
        ...bid,
        formattedBidDate: new Date(bid.bidAt).toLocaleString('pl-PL', {
          year: 'numeric',
          month: 'short',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit'
        }),
        isCurrentUserBid: res.locals.user && 
          bid.user && 
          (typeof bid.user === 'object' ? bid.user._id.toString() : bid.user) === res.locals.user._id.toString()
      }));
    }

    res.render('pages/auction-detail', {
      title: auctionData.title,
      auction: auctionData,
      user: res.locals.user,
      isAuthenticated: res.locals.isAuthenticated
    });
  } catch (error) {
    console.error('Error fetching auction detail:', error);
    req.flash('error', 'Failed to load auction details');
    res.status(500).redirect('/auctions');
  }
};

exports.getCreateAuctionForm = async (req, res) => {
  if (!res.locals.isAuthenticated) {
    req.flash('error', 'Please login to create an auction');
    return res.status(401).redirect('/auth/login');
  }

  res.render('pages/create-auction', {
    title: 'Create New Auction',
    user: res.locals.user,
    isAuthenticated: res.locals.isAuthenticated
  });
};

exports.createAuction = async (req, res) => {
  try {
    if (!res.locals.isAuthenticated) {
      req.flash('error', 'Please login to create an auction');
      return res.status(401).redirect('/auth/login');
    }

    const { title, description, startingPrice, endDate, endTime } = req.body;

    let endDateTime;
    if (endDate instanceof Date && !isNaN(endDate)) {
      const [hours, minutes] = (endTime || '23:59').split(':').map(Number);
      endDateTime = new Date(endDate);
      endDateTime.setHours(hours, minutes, 0, 0);
    } else if (typeof endDate === 'string' && endDate && endTime) {
      // endDate is a string, combine with endTime using ISO format
      endDateTime = new Date(`${endDate}T${endTime}`);
    } else {
      // Invalid date/time combination
      req.flash('error', 'Invalid end date or time');
      return res.status(400).redirect('/auctions/create');
    }

    if (isNaN(endDateTime.getTime())) {
      req.flash('error', 'Invalid end date or time');
      return res.status(400).redirect('/auctions/create');
    }

    const now = new Date();
    if (endDateTime <= now) {
      req.flash('error', 'End date and time must be in the future');
      return res.status(400).redirect('/auctions/create');
    }

    const auction = new Auction({
      title,
      description,
      startingPrice: parseFloat(startingPrice),
      currentPrice: parseFloat(startingPrice),
      endDate: endDateTime,
      createdBy: res.locals.user._id
    });

    await auction.save();

    req.flash('success', 'Auction created successfully!');
    res.redirect(`/auctions/${auction._id}`);
  } catch (error) {
    console.error('Error creating auction:', error);
    
    if (error.name === 'ValidationError') {
      const messages = Object.values(error.errors).map(err => err.message);
      req.flash('error', messages.join(', '));
      return res.status(400).redirect('/auctions/create');
    } else {
      req.flash('error', 'Failed to create auction');
      return res.status(500).redirect('/auctions/create');
    }
  }
};

exports.placeBid = async (req, res) => {
  try {
    if (!res.locals.isAuthenticated) {
      req.flash('error', 'Please login to place a bid');
      return res.status(401).redirect(`/auctions/${req.params.id}`);
    }

    const { amount } = req.body;
    const bidAmount = parseFloat(amount);

    const auction = await Auction.findById(req.params.id);

    if (!auction) {
      req.flash('error', 'Auction not found');
      return res.status(404).redirect('/auctions');
    }

    auction.checkAndUpdateStatus();
    if (auction.status !== 'active') {
      req.flash('error', 'This auction has ended');
      return res.status(400).redirect(`/auctions/${req.params.id}`);
    }

    const createdById = auction.createdBy instanceof Object ? auction.createdBy._id : auction.createdBy;
    if (createdById.toString() === res.locals.user._id.toString()) {
      req.flash('error', 'You cannot bid on your own auction');
      return res.status(403).redirect(`/auctions/${req.params.id}`);
    }

    auction.addBid({
      user: res.locals.user._id,
      username: res.locals.user.username,
      amount: bidAmount
    });

    await auction.save();

    req.flash('success', `Bid of $${bidAmount.toFixed(2)} placed successfully!`);
    res.redirect(`/auctions/${req.params.id}`);
  } catch (error) {
    console.error('Error placing bid:', error);
    
    if (error.message.includes('higher than current price')) {
      req.flash('error', error.message);
      return res.status(400).redirect(`/auctions/${req.params.id}`);
    } else if (error.message.includes('not active')) {
      req.flash('error', error.message);
      return res.status(400).redirect(`/auctions/${req.params.id}`);
    } else {
      req.flash('error', 'Failed to place bid');
      return res.status(500).redirect(`/auctions/${req.params.id}`);
    }
  }
};

exports.getMyAuctions = async (req, res) => {
  try {
    if (!res.locals.isAuthenticated) {
      req.flash('error', 'Please login to view your auctions');
      return res.status(401).redirect('/auth/login');
    }

    const auctions = await Auction.findByUser(res.locals.user._id)
      .populate('bids.user', 'username email');

    const auctionsData = auctions.map(auction => {
      auction.checkAndUpdateStatus();
      return auction.toObject();
    });

    res.render('pages/my-auctions', {
      title: 'My Auctions',
      auctions: auctionsData,
      description: "",
      user: res.locals.user,
      isAuthenticated: res.locals.isAuthenticated
    });
  } catch (error) {
    console.error('Error fetching user auctions:', error);
    req.flash('error', 'Failed to load your auctions');
    res.status(500).redirect('/');
  }
};

exports.getMyBids = async (req, res) => {
  try {
    if (!res.locals.isAuthenticated) {
      req.flash('error', 'Please login to view your bids');
      return res.status(401).redirect('/auth/login');
    }

    const auctions = await Auction.findWhereUserBidded(res.locals.user._id)
      .populate('createdBy', 'username email');

    const auctionsData = auctions.map(auction => {
      auction.checkAndUpdateStatus();
      return auction.toObject();
    });

    res.render('pages/my-bids', {
      title: 'Auctions I Bidded On',
      description: "",
      auctions: auctionsData,
      user: res.locals.user,
      isAuthenticated: res.locals.isAuthenticated
    });
  } catch (error) {
    console.error('Error fetching user bids:', error);
    req.flash('error', 'Failed to load your bids');
    res.status(500).redirect('/');
  }
};

exports.deleteAuction = async (req, res) => {
  try {
    if (!res.locals.isAuthenticated) {
      req.flash('error', 'Please login to delete an auction');
      return res.status(401).redirect('/auth/login');
    }

    const auction = await Auction.findById(req.params.id);

    if (!auction) {
      req.flash('error', 'Auction not found');
      return res.status(404).redirect('/auctions/my-auctions');
    }

    const createdById = auction.createdBy instanceof Object ? auction.createdBy._id : auction.createdBy;
    if (createdById.toString() !== res.locals.user._id.toString()) {
      req.flash('error', 'You can only delete your own auctions');
      return res.status(403).redirect('/auctions/my-auctions');
    }

    await auction.deleteOne();

    req.flash('success', 'Auction deleted successfully');
    res.redirect('/auctions/my-auctions');
  } catch (error) {
    console.error('Error deleting auction:', error);
    req.flash('error', 'Failed to delete auction');
    res.status(500).redirect('/auctions/my-auctions');
  }
};

exports.getUserProfile = async (req, res) => {
  try {
    const userId = req.params.user_id;
    
    const user = await User.findById(userId);
    if (!user) {
      req.flash('error', 'User not found');
      return res.status(404).redirect('/');
    }
    
    const auctions = await Auction.findByUser(userId)
      .populate('bids.user', 'username email');
    
    const bidAuctions = await Auction.findWhereUserBidded(userId)
      .populate('createdBy', 'username email');
    
    const auctionsData = auctions.map(auction => {
      auction.checkAndUpdateStatus();
      return auction.toObject();
    });
    
    const bidAuctionsData = bidAuctions.map(auction => {
      auction.checkAndUpdateStatus();
      return auction.toObject();
    });
    
    const userBids = bidAuctionsData.map(auction => {
      const userBid = auction.bids.find(bid => 
        bid.user && bid.user._id && bid.user._id.toString() === userId.toString()
      );
      return {
        auction: {
          _id: auction._id,
          title: auction.title,
          status: auction.status,
          currentPrice: auction.currentPrice,
          timeRemaining: auction.timeRemaining,
          bidCount: auction.bidCount,
        },
        bid: userBid
      };
    });

    res.render('pages/user-profile', {
      title: `${user.username}'s Profile`,
      description: `${user.username}'s profile page}`,
      profileUser: user,
      auctions: auctionsData,
      userBids: userBids,
      user: res.locals.user,
      isAuthenticated: res.locals.isAuthenticated
    });
  } catch (error) {
    console.error('Error fetching user profile:', error);
    
    if (error.name === 'CastError' && error.kind === 'ObjectId') {
      req.flash('error', 'Invalid user ID');
      return res.status(400).redirect('/');
    } else {
      req.flash('error', 'Failed to load user profile');
      return res.status(500).redirect('/');
    }
  }
};
