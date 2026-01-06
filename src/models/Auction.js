const mongoose = require('mongoose');

const bidSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Bidder is required']
    },
    username: {
      type: String,
      required: [true, 'Bidder username is required']
    },
    amount: {
      type: Number,
      required: [true, 'Bid amount is required'],
      min: [0, 'Bid amount cannot be negative']
    },
    bidAt: {
      type: Date,
      default: Date.now
    }
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

const auctionSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Auction title is required'],
      trim: true,
      minlength: [3, 'Title must be at least 3 characters'],
      maxlength: [100, 'Title cannot exceed 100 characters']
    },
    description: {
      type: String,
      required: [true, 'Auction description is required'],
      trim: true,
      maxlength: [2000, 'Description cannot exceed 2000 characters']
    },
    startingPrice: {
      type: Number,
      required: [true, 'Starting price is required'],
      min: [0, 'Starting price cannot be negative']
    },
    currentPrice: {
      type: Number,
      default: function() {
        return this.startingPrice;
      }
    },
    endDate: {
      type: Date,
      required: [true, 'End date is required'],
      validate: {
        validator: function(value) {
          return value > new Date();
        },
        message: 'End date must be in the future'
      }
    },
    status: {
      type: String,
      enum: ['active', 'ended', 'cancelled'],
      default: 'active'
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Auction creator is required']
    },
    bids: [bidSchema]
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true }
  }
);

auctionSchema.index({ status: 1, endDate: 1 });
auctionSchema.index({ createdBy: 1 });
auctionSchema.index({ title: 'text', description: 'text' });

auctionSchema.virtual('isActive').get(function() {
  return this.status === 'active' && new Date() < this.endDate;
});

auctionSchema.virtual('formattedEndDate').get(function() {
  return this.endDate.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
});

auctionSchema.virtual('timeRemaining').get(function() {
  if (!this.isActive) return 'Ended';
  
  const now = new Date();
  const diff = this.endDate - now;
  
  if (diff <= 0) return 'Ended';
  
  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((diff % (1000 * 60 * 60)) / (1000 * 60));
  
  if (days > 0) {
    return `${days}d ${hours}h ${minutes}m`;
  } else if (hours > 0) {
    return `${hours}h ${minutes}m`;
  } else {
    return `${minutes}m`;
  }
});

auctionSchema.virtual('bidCount').get(function() {
  return this.bids ? this.bids.length : 0;
});

auctionSchema.virtual('highestBidder').get(function() {
  if (!this.bids || this.bids.length === 0) return null;
  return this.bids[this.bids.length - 1];
});

auctionSchema.methods.addBid = function(bidData) {
  if (!this.isActive) {
    throw new Error('Auction is not active');
  }
  
  if (bidData.amount <= this.currentPrice) {
    throw new Error('Bid amount must be higher than current price');
  }
  
  this.bids.push(bidData);
  this.currentPrice = bidData.amount;
  
  return this.bids[this.bids.length - 1];
};

auctionSchema.methods.checkAndUpdateStatus = function() {
  if (this.status === 'active' && new Date() >= this.endDate) {
    this.status = 'ended';
  }
  return this.status;
};

auctionSchema.statics.findActiveAuctions = function() {
  return this.find({
    status: 'active',
    endDate: { $gt: new Date() }
  }).sort({ createdAt: -1 });
};

auctionSchema.statics.findByUser = function(userId) {
  return this.find({ createdBy: userId }).sort({ createdAt: -1 });
};

auctionSchema.statics.findWhereUserBidded = function(userId) {
  return this.find({
    'bids.user': userId
  }).sort({ 'bids.bidAt': -1 });
};

const Auction = mongoose.model('Auction', auctionSchema);

module.exports = Auction;
