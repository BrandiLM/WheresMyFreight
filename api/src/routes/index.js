const express = require('express');
const router = express.Router();

const authRoutes = require('./auth');
const dashboardRoutes = require('./dashboard');
const shipmentsRoutes = require('./shipments');
const invoicesRoutes = require('./invoices');
const vendorRoutes = require('./vendor');
const adminRoutes = require('./admin');
const publicRoutes = require('./public');

router.use('/auth', authRoutes);
router.use('/dashboard', dashboardRoutes);
router.use('/shipments', shipmentsRoutes);
router.use('/invoices', invoicesRoutes);
router.use('/vendor', vendorRoutes);
router.use('/admin', adminRoutes);
router.use('/track', publicRoutes);

module.exports = router;