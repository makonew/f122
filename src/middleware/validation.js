const { body, param, validationResult } = require('express-validator');

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const passwordRegex = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]/;

const handleValidationErrors = (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        // Check if this is an API request or web request
        const isApiRequest = req.path.startsWith('/api') || req.xhr || req.headers.accept?.includes('application/json');
        
        if (isApiRequest) {
            return res.status(400).json({
                success: false,
                errors: errors.array().map(err => ({
                    field: err.path,
                    message: err.msg
                }))
            });
        } else {
            // Web route - flash individual errors and preserve form data
            const errorArray = errors.array().map(err => ({
                field: err.path,
                message: err.msg
            }));
            
            console.log('[Validation] Error details:', JSON.stringify(errorArray, null, 2));
            
            // Flash the full error array for field-by-field display
            req.flash('validationErrors', JSON.stringify(errorArray));
            
            // Flash a summary message
            req.flash('error', `Validation failed: ${errorArray.length} error(s) found. Please check the form below.`);
            
            // Preserve form data so user doesn't have to re-fill
            req.flash('formData', JSON.stringify(req.body));
            
            return res.redirect('back');
        }
    }
    next();
};

const registerValidation = [
    body('username')
        .trim()
        .notEmpty().withMessage('Username is required')
        .isLength({ min: 3 }).withMessage('Username must be at least 3 characters long'),
    body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .matches(emailRegex).withMessage('Invalid email format'),
    body('password')
        .notEmpty().withMessage('Password is required')
        .isLength({ min: 8 }).withMessage('Password must be at least 8 characters long')
        .matches(passwordRegex).withMessage('Password must contain at least one uppercase letter, one lowercase letter, one number, and one special character'),
    body('confirmPassword')
        .notEmpty().withMessage('Confirm password is required')
        .custom((value, { req }) => {
            if (value !== req.body.password) {
                throw new Error('Passwords do not match');
            }
            return true;
        }),
    handleValidationErrors
];

const loginValidation = [
    body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .matches(emailRegex).withMessage('Invalid email format'),
    body('password')
        .notEmpty().withMessage('Password is required'),
    handleValidationErrors
];

const profileUpdateValidation = [
    body('username')
        .trim()
        .notEmpty().withMessage('Username is required')
        .isLength({ min: 3 }).withMessage('Username must be at least 3 characters long'),
    body('email')
        .trim()
        .notEmpty().withMessage('Email is required')
        .matches(emailRegex).withMessage('Invalid email format'),
    handleValidationErrors
];

const objectIdValidation = (paramName) => [
    param(paramName)
        .isMongoId().withMessage(`Invalid ${paramName}`),
    handleValidationErrors
];

const auctionValidation = [
    body('title')
        .trim()
        .notEmpty().withMessage('Title is required')
        .isLength({ min: 3, max: 100 }).withMessage('Title must be between 3 and 100 characters'),
    body('description')
        .trim()
        .notEmpty().withMessage('Description is required')
        .isLength({ max: 2000 }).withMessage('Description cannot exceed 2000 characters'),
    body('startingPrice')
        .isFloat({ min: 0 }).withMessage('Starting price cannot be negative'),
    body('endDate')
        .notEmpty().withMessage('End date is required')
        .isISO8601().toDate().withMessage('Invalid date format'),
    body('endTime')
        .notEmpty().withMessage('End time is required')
        .matches(/^([01]?[0-9]|2[0-3]):[0-5][0-9]$/).withMessage('Invalid time format (use HH:MM)')
        .custom((value, { req }) => {
            const endDate = req.body.endDate;
            const endTime = req.body.endTime;
            if (endDate && endTime) {
                const endDateTime = new Date(`${endDate}T${endTime}`);
                const now = new Date();
                const minDuration = 60 * 60 * 1000; // 1 hour in milliseconds
                
                if (endDateTime <= now) {
                    throw new Error('End date and time must be in the future');
                }
                if (endDateTime - now < minDuration) {
                    throw new Error('Auction must last at least 1 hour');
                }
            }
            return true;
        }),
    handleValidationErrors
];

const bidValidation = (getCurrentBid = null) => [
    body('amount')
        .isFloat({ min: 0.01 }).withMessage('Bid amount must be a positive number')
        .custom(async (value, { req }) => {
            if (getCurrentBid) {
                const currentBid = await getCurrentBid(req.params.auctionId);
                if (currentBid && value <= currentBid) {
                    throw new Error(`Bid must be greater than ${currentBid}`);
                }
            }
            return true;
        }),
    handleValidationErrors
];

module.exports = {
    registerValidation,
    loginValidation,
    profileUpdateValidation,
    objectIdValidation,
    auctionValidation,
    bidValidation,
    handleValidationErrors
};
