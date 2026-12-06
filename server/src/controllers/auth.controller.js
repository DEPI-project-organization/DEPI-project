import { register, login, getMe } from '../services/auth.service.js';

export async function registerHandler(req, res, next) {
  try {
    const result = await register(req.body);
    return res.status(201).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function loginHandler(req, res, next) {
  try {
    const result = await login(req.body);
    return res.status(200).json(result);
  } catch (error) {
    return next(error);
  }
}

export async function meHandler(req, res, next) {
  try {
    const user = await getMe(req.user.id);
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
}
