// teacherController.js – placeholder implementations for teacher routes

// Each handler is wrapped by asyncHandler in the route definition.
// For now we simply return a 501 Not Implemented JSON response.

export const getDashboard = async (req, res) => {
  res.status(501).json({ error: { code: 'NOT_IMPLEMENTED', message: 'Teacher dashboard not implemented yet' } });
};
