// DOM Elements
const loginForm = document.getElementById('loginFormElement');
const loginTab = document.getElementById('loginTab');
const registerTab = document.getElementById('registerTab');
const loginFormDiv = document.getElementById('loginForm');
const registerFormDiv = document.getElementById('registerForm');
const switchToRegisterLink = document.getElementById('switchToRegister');
const switchToLoginLink = document.getElementById('switchToLogin');

// API URL from config
const API_URL = (typeof CONFIG !== 'undefined' && CONFIG.API_BASE_URL) ? CONFIG.API_BASE_URL : 'http://localhost:3000';

// Tab switching functionality
loginTab.addEventListener('click', () => {
    loginFormDiv.style.display = 'block';
    registerFormDiv.style.display = 'none';
    loginTab.classList.replace('btn-outline-primary', 'btn-primary');
    registerTab.classList.replace('btn-primary', 'btn-outline-primary');
});

registerTab.addEventListener('click', () => {
    loginFormDiv.style.display = 'none';
    registerFormDiv.style.display = 'block';
    registerTab.classList.replace('btn-outline-primary', 'btn-primary');
    loginTab.classList.replace('btn-primary', 'btn-outline-primary');
});

switchToRegisterLink.addEventListener('click', (e) => {
    e.preventDefault();
    registerTab.click();
});

switchToLoginLink.addEventListener('click', (e) => {
    e.preventDefault();
    loginTab.click();
});

// Login form submission
loginForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('loginUsername').value;
    const password = document.getElementById('loginPassword').value;
    const role = document.getElementById('loginRole').value;

    try {
        const response = await fetch(`${API_URL}/api/login`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, password, role })
        });

        const data = await response.json();
        console.log('Login API response:', data); // Debug log

        if (data.success) {
            // Store auth token (JWT)
            localStorage.setItem('lms_token', data.token);
            localStorage.setItem('lms_role', data.role);
            localStorage.setItem('lms_username', data.username);

            // Redirect based on role
            switch (data.role) {
                case 'student':
                    window.location.href = 'student.html';
                    break;
                case 'instructor':
                    window.location.href = 'instructor.html';
                    break;
                case 'admin':
                    window.location.href = 'admin.html';
                    break;
                default:
                    alert('Invalid role specified');
            }
        } else {
            alert((data.error || data.message || 'Login failed. Please try again.') + '\n(Username: ' + username + ', Role: ' + role + ')');
        }
    } catch (error) {
        console.error('Login error:', error);
        alert('Login failed. Please check if the server is running. Error: ' + error);
    }
});

// Register form submission
document.querySelector('#registerForm form').addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const username = document.getElementById('registerUsername').value;
    const email = document.getElementById('registerEmail').value;
    const password = document.getElementById('registerPassword').value;
    const role = document.getElementById('registerRole').value;

    try {
        const response = await fetch(`${API_URL}/api/register`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ username, email, password, role })
        });

        const data = await response.json();
        console.log('Register API response:', data); // Debug log

        if (data.success) {
            alert('Registration successful! Please login.');
            loginTab.click();
        } else {
            alert((data.error || data.message || 'Registration failed. Please try again.') + '\n(Username: ' + username + ', Email: ' + email + ', Role: ' + role + ')');
        }
    } catch (error) {
        console.error('Registration error:', error);
        alert('Registration failed. Please check if the server is running. Error: ' + error);
    }
});

// Check authentication status on page load
function checkAuth() {
    const token = localStorage.getItem('lms_token');
    const role = localStorage.getItem('lms_role');
    
    if (token && role) {
        switch (role) {
            case 'student':
                window.location.href = 'student.html';
                break;
            case 'instructor':
                window.location.href = 'instructor.html';
                break;
            case 'admin':
                window.location.href = 'admin.html';
                break;
        }
    }
}

// Only run auth check if not on login.html
if (!window.location.pathname.endsWith('login.html')) {
    checkAuth();
}

// REMOVED THE AUTOMATIC COURSE CREATION CODE THAT WAS CAUSING THE POPUP

// Fetch and display all courses
function loadCourses() {
  fetch(`${API_URL}/api/courses`)
    .then(res => res.json())
    .then(courses => {
      const tbody = document.querySelector('#coursesTable tbody');
      if (!tbody) return; // Exit if table doesn't exist
      
      tbody.innerHTML = '';
      courses.forEach(course => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td><input type="text" value="${course.title}" class="form-control form-control-sm" data-id="${course._id}" data-field="title" disabled></td>
          <td><input type="text" value="${course.description}" class="form-control form-control-sm" data-id="${course._id}" data-field="description" disabled></td>
          <td><input type="text" value="${course.instructor}" class="form-control form-control-sm" data-id="${course._id}" data-field="instructor" disabled></td>
          <td>
            <button class="btn btn-primary btn-sm edit-btn" data-id="${course._id}">Edit</button>
            <button class="btn btn-success btn-sm save-btn" data-id="${course._id}" style="display:none;">Save</button>
            <button class="btn btn-danger btn-sm delete-btn" data-id="${course._id}">Delete</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    })
    .catch(error => {
      console.error('Error loading courses:', error);
      showError('coursesTable', 'general', 'Error loading courses. Please try again.');
    });
}

// Add a new course
const addCourseForm = document.getElementById('addCourseForm');
if (addCourseForm) {
  addCourseForm.onsubmit = function(e) {
    e.preventDefault();
    const title = document.getElementById('courseTitle').value;
    const description = document.getElementById('courseDesc').value;
    const instructor = document.getElementById('courseInstructor').value;

    fetch(`${API_URL}/api/courses`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title, description, instructor })
    })
    .then(res => res.json())
    .then(data => {
      if (data.success) {
        loadCourses();
        this.reset();
        // Show success message
        const successDiv = document.createElement('div');
        successDiv.className = 'alert alert-success mt-3';
        successDiv.textContent = 'Course added successfully!';
        this.appendChild(successDiv);
        setTimeout(() => successDiv.remove(), 3000);
      } else {
        if (data.errors) {
          data.errors.forEach(error => {
            showError('addCourseForm', error.param, error.msg);
          });
        } else {
          showError('addCourseForm', 'general', data.message);
        }
      }
    })
    .catch(error => {
      console.error('Error adding course:', error);
      showError('addCourseForm', 'general', 'Error adding course. Please try again.');
    });
  };
}

// Delegate edit, save, and delete actions
const coursesTable = document.querySelector('#coursesTable tbody');
if (coursesTable) {
  coursesTable.onclick = function(e) {
    const id = e.target.getAttribute('data-id');
    if (!id) return;

    if (e.target.classList.contains('edit-btn')) {
      // Enable editing
      this.querySelectorAll(`input[data-id="${id}"]`).forEach(input => input.disabled = false);
      this.querySelector(`.edit-btn[data-id="${id}"]`).style.display = 'none';
      this.querySelector(`.save-btn[data-id="${id}"]`).style.display = 'inline-block';
    }
    
    if (e.target.classList.contains('save-btn')) {
      // Save changes
      const row = e.target.closest('tr');
      const title = row.querySelector('input[data-field="title"]').value;
      const description = row.querySelector('input[data-field="description"]').value;
      const instructor = row.querySelector('input[data-field="instructor"]').value;

      fetch(`${API_URL}/api/courses/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, description, instructor })
      })
      .then(res => res.json())
      .then(data => {
        if (data.success) {
          loadCourses();
          // Show success message
          const successDiv = document.createElement('div');
          successDiv.className = 'alert alert-success mt-3';
          successDiv.textContent = 'Course updated successfully!';
          coursesTable.parentNode.insertBefore(successDiv, coursesTable);
          setTimeout(() => successDiv.remove(), 3000);
        } else {
          if (data.errors) {
            data.errors.forEach(error => {
              showError('coursesTable', error.param, error.msg);
            });
          } else {
            showError('coursesTable', 'general', data.message);
          }
        }
      })
      .catch(error => {
        console.error('Error updating course:', error);
        showError('coursesTable', 'general', 'Error updating course. Please try again.');
      });
    }
    
    if (e.target.classList.contains('delete-btn')) {
      if (confirm('Are you sure you want to delete this course?')) {
        fetch(`${API_URL}/api/courses/${id}`, { 
          method: 'DELETE' 
        })
        .then(res => res.json())
        .then(data => {
          if (data.success) {
            loadCourses();
            // Show success message
            const successDiv = document.createElement('div');
            successDiv.className = 'alert alert-success mt-3';
            successDiv.textContent = 'Course deleted successfully!';
            coursesTable.parentNode.insertBefore(successDiv, coursesTable);
            setTimeout(() => successDiv.remove(), 3000);
          } else {
            showError('coursesTable', 'general', data.message);
          }
        })
        .catch(error => {
          console.error('Error deleting course:', error);
          showError('coursesTable', 'general', 'Error deleting course. Please try again.');
        });
      }
    }
  };
}

// Initial load of courses if table exists
if (document.querySelector('#coursesTable')) {
  loadCourses();
}

// Helper functions for error handling
function showError(formId, field, message) {
  const form = document.getElementById(formId);
  const errorDiv = document.createElement('div');
  errorDiv.className = 'alert alert-danger mt-2';
  errorDiv.textContent = message;
  
  if (field === 'general') {
    form.insertBefore(errorDiv, form.firstChild);
  } else {
    const input = form.querySelector(`#${field}`);
    if (input) {
      input.classList.add('is-invalid');
      input.parentNode.appendChild(errorDiv);
    }
  }
}

function clearErrors(formId) {
  const form = document.getElementById(formId);
  // Remove all error messages
  form.querySelectorAll('.alert-danger').forEach(el => el.remove());
  // Remove invalid class from inputs
  form.querySelectorAll('.is-invalid').forEach(el => el.classList.remove('is-invalid'));
}