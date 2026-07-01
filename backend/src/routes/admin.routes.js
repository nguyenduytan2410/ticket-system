const router = require('express').Router();
const validate = require('../middlewares/validate');
const requireAdminAuth = require('../middlewares/auth.middleware');
const { loginSchema } = require('../validations/admin.validation');
const adminController = require('../controllers/admin.controller');

router.post('/login', validate(loginSchema), adminController.login);
router.get('/stats', requireAdminAuth, adminController.getStats);
router.get('/held-tickets', requireAdminAuth, adminController.getHeldTickets);

module.exports = router;
