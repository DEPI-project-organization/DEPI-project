import { getProfile, updateProfile, changePassword } from '../services/profile.service.js';
import ApiError from '../utils/ApiError.js';
import { isNonEmptyString } from '../validators/validate.js';

export async function getHandler(req, res, next) {
  try {
    const user = await getProfile(req.user.id);
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
}

export async function updateHandler(req, res, next) {
  try {
    const { name } = req.body || {};

    if (!isNonEmptyString(name) || name.trim().length < 2) {
      throw new ApiError(400, 'الرجاء إدخال الاسم (حرفان على الأقل)');
    }

    const user = await updateProfile(req.user.id, { name });
    return res.status(200).json({ user });
  } catch (error) {
    return next(error);
  }
}

export async function changePasswordHandler(req, res, next) {
  try {
    const { currentPassword, newPassword } = req.body || {};

    if (!isNonEmptyString(currentPassword)) {
      throw new ApiError(400, 'الرجاء إدخال كلمة المرور الحالية');
    }

    await changePassword(req.user.id, { currentPassword, newPassword });
    return res.status(200).json({ message: 'تم تغيير كلمة المرور بنجاح' });
  } catch (error) {
    return next(error);
  }
}
