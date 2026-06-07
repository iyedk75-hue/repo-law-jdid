import { useState, useEffect } from 'react';
import { Alert, Snackbar } from '@mui/material';

/**
 * Floating success/error popup — matches the candidate quiz Snackbar look
 * (top-center, filled, auto-hiding). API is unchanged: { type, message }.
 */
export default function FlashBanner({ type = 'success', message }) {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (message) setOpen(true);
  }, [message]);

  const handleClose = (_, reason) => {
    if (reason === 'clickaway') return;
    setOpen(false);
  };

  if (!message) return null;
  const severity = type === 'success' ? 'success' : 'error';

  return (
    <Snackbar
      open={open}
      autoHideDuration={4000}
      onClose={handleClose}
      anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
    >
      <Alert onClose={handleClose} severity={severity} variant="filled" sx={{ width: '100%' }}>
        {message}
      </Alert>
    </Snackbar>
  );
}
