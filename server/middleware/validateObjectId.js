import mongoose from 'mongoose';
import AppError from '../utils/AppError.js';

function validateObjectId(paramName = 'id') {
  return (req, _res, next) => {
    const value = req.params?.[paramName];
    if (value === undefined) return next();
    if (!mongoose.Types.ObjectId.isValid(String(value))) {
      return next(new AppError('VALIDATION', `Invalid ${paramName}`, 400, [{ field: paramName, message: 'Must be a valid id' }]));
    }
    next();
  };
}

export default validateObjectId;
