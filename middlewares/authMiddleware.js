const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { refreshAccessToken } = require('../services/airtableService');

exports.protect = async (req, res, next) => {
    let token;

    if (req.cookies.token) {
        token = req.cookies.token;
    }

    if (!token) {
        return res.status(401).json({ message: 'Not authorized, no token' });
    }

    try {
        const decoded = jwt.verify(token, process.env.SESSION_SECRET);
        req.user = await User.findById(decoded.id);

        if (!req.user) {
            return res.status(401).json({ message: 'Not authorized, user not found' });
        }

        // Check if Airtable token is expired and refresh if needed
        if (req.user.tokenExpiresAt && req.user.tokenExpiresAt < new Date()) {
            try {
                const data = await refreshAccessToken(req.user.refreshToken);
                req.user.accessToken = data.access_token;
                req.user.refreshToken = data.refresh_token; // Refresh token might rotate
                req.user.tokenExpiresAt = new Date(Date.now() + data.expires_in * 1000);
                await req.user.save();
            } catch (refreshError) {
                console.error('Token Refresh Failed:', refreshError.response?.data || refreshError.message);
                return res.status(401).json({ message: 'Airtable session expired, please login again' });
            }
        }

        next();
    } catch (error) {
        console.error(error);
        res.status(401).json({ message: 'Not authorized, token failed' });
    }
};
