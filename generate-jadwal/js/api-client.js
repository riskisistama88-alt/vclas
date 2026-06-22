/**
 * js/api-client.js — Helper AJAX untuk MongoSched PHP Backend
 */

const API_BASE = 'api';

async function apiGet(endpoint) {
  const res = await fetch(`${API_BASE}/${endpoint}`);
  return await res.json();
}

async function apiPost(endpoint, data) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return await res.json();
}

async function apiPut(endpoint, data) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return await res.json();
}

async function apiDelete(endpoint, data) {
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'DELETE',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(data),
  });
  return await res.json();
}

async function apiUploadFile(endpoint, file) {
  const formData = new FormData();
  formData.append('file', file);
  const res = await fetch(`${API_BASE}/${endpoint}`, {
    method: 'POST',
    body: formData,
  });
  return await res.json();
}

// Contoh penggunaan:
// const teachers = await apiGet('teachers.php');
// await apiPost('teachers.php', { name: 'Budi', subject: 'Math', ... });
// await apiPut('teachers.php', { id: 1, name: 'Budi Updated', ... });
// await apiDelete('teachers.php', { id: 1 });
// await apiUploadFile('import-csv.php', fileInput.files[0]);
