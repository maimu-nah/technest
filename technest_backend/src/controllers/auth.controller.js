const ApiError = require('../utils/ApiError');
const asyncHandler = require('../utils/asyncHandler');
const { prisma } = require('../config/db');
const bcrypt = require('bcryptjs');
const {
  generateAccessToken,
  generateRefreshToken,
  setRefreshCookie,
} = require('../utils/generateToken');
const { success } = require('../utils/ApiResponse');
const jwt = require('jsonwebtoken');

exports.register = asyncHandler(async (req, res) => {
  const { name, email, password } = req.validated.body;

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    throw new ApiError(400, 'Email already registered');
  }

  const hashed = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { name, email, password: hashed, isVerified: true, verifyToken: null },
  });

  success(res, 201, null, 'Registered successfully. You can now log in.');
});

exports.login = asyncHandler(async (req, res) => {
  const { email, password } = req.validated.body;

  const user = await prisma.user.findUnique({
    where: { email },
    select: {
      id: true,
      name: true,
      email: true,
      password: true,
      role: true,
    },
  });

  if (!user?.password || !(await bcrypt.compare(password, user.password))) {
    throw new ApiError(401, 'Invalid email or password');
  }

  const accessToken = generateAccessToken(user.id, user.role);
  const refreshToken = generateRefreshToken(user.id);

  await prisma.refreshToken.create({
    data: { token: refreshToken, userId: user.id },
  });

  setRefreshCookie(res, refreshToken);
  success(
    res,
    200,
    {
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      accessToken,
    },
    'Login Successful'
  );
});

exports.refreshToken = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) throw new ApiError(401, 'No refresh token');

  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_REFRESH_SECRET);
  } catch {
    throw new ApiError(401, 'Invalid or expired refresh token');
  }

  const stored = await prisma.refreshToken.findUnique({ where: { token } });
  if (!stored || stored.userId !== decoded.id) {
    throw new ApiError(401, 'Invalid refresh Token');
  }

  const user = await prisma.user.findUnique({
    where: { id: stored.userId },
    select: { id: true, name: true, email: true, role: true },
  });
  if (!user) throw new ApiError(401, 'User not found');

  const newAccessToken = generateAccessToken(user.id, user.role);
  success(res, 200, {
    accessToken: newAccessToken,
    user: { id: user.id, name: user.name, email: user.email, role: user.role },
  });
});

exports.logout = asyncHandler(async (req, res) => {
  const token = req.cookies.refreshToken;
  if (token) {
    await prisma.refreshToken.deleteMany({ where: { token, userId: req.user.id } });
  }

  res.clearCookie('refreshToken');
  success(res, 200, null, 'Logged out');
});
