import axios from 'axios';

const api = axios.create({
  baseURL: 'http://localhost:5000/api'
});

api.interceptors.response.use(
  r => r,
  err => {
    const status = err.response?.status;
    if (status === 413) {
      err.apiUserMessage = 'El contenido enviado es demasiado grande. Reduce imágenes o el número de pasos.';
    } else if (status === 429) {
      err.apiUserMessage = 'Demasiadas peticiones seguidas. Espera un momento e inténtalo de nuevo.';
    }
    return Promise.reject(err);
  }
);

export default api;
