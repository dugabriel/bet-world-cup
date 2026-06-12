function ensureAuthenticated(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated()) {
    return next();
  }
  res.redirect('/login');
}

function ensureAdmin(req, res, next) {
  if (req.isAuthenticated && req.isAuthenticated() && req.user && req.user.isAdmin) {
    return next();
  }
  res.status(403).render('error', { 
    message: 'Acesso negado. Apenas administradores podem acessar esta página.',
    user: req.user
  });
}

module.exports = {
  ensureAuthenticated,
  ensureAdmin
};
