'use strict';

const notFound  = (res, msg = 'Not found') =>
  res.status(404).json({ success: false, error: msg });

const forbidden = (res, msg = 'Forbidden') =>
  res.status(403).json({ success: false, error: msg });

// Joins firstName + lastName from a profile sub-doc; returns `fallback` when both are absent.
const formatName = (profile, fallback = '—') =>
  [profile?.firstName, profile?.lastName].filter(Boolean).join(' ') || fallback;

module.exports = { notFound, forbidden, formatName };
