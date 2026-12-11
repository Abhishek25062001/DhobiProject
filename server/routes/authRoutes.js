import express from 'express';
import {
  register,
  login,
  getMe,
  getProfile,
  updateProfile,
  uploadAvatar,
  addAlternatePhone,
  deleteAlternatePhone,
  addAddress,
  updateAddress,
  deleteAddress,
  customerFirebaseLogin,
  completeOnboarding,
  staffLogin
} from '../controllers/authController.js';
import { protect } from '../middleware/authMiddleware.js';
import { deleteCustomerAccount } from '../services/accountDeletion.js';
import { authLimiter, proxyConnectionLimiter } from '../middleware/securityMiddleware.js';

const router = express.Router();

router.post('/customer/firebase-login', proxyConnectionLimiter, authLimiter, customerFirebaseLogin);
router.post('/complete-onboarding', protect, completeOnboarding);
router.post('/staff/login', proxyConnectionLimiter, authLimiter, staffLogin);
router.post('/register', proxyConnectionLimiter, authLimiter, register);
router.post('/login', proxyConnectionLimiter, authLimiter, login);

router.get('/me', protect, getMe);
router.get('/profile', protect, getProfile);
router.put('/profile', protect, updateProfile);
router.post('/profile/avatar', protect, uploadAvatar);
router.post('/profile/phones', protect, addAlternatePhone);
router.delete('/profile/phones/:phoneId', protect, deleteAlternatePhone);

router.post('/addresses', protect, addAddress);
router.put('/addresses/:addressId', protect, updateAddress);
router.delete('/addresses/:addressId', protect, deleteAddress);

// Customer-requested account erasure (required for the mobile app stores). See accountDeletion.js.
router.delete('/account', protect, authLimiter, async (req, res) => {
  try {
    await deleteCustomerAccount(req.user, req.body);
    return res.json({ success: true, message: 'Your account has been deleted.' });
  } catch (error) {
    if (!error.statusCode) console.error('[Delete Account Error]:', error.name);
    return res.status(error.statusCode || 500).json({ success: false, message: error.statusCode ? error.message : 'Your account could not be deleted. Please try again.' });
  }
});

export default router;
