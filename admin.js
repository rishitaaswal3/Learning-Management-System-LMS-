document.addEventListener('DOMContentLoaded', function() {
  console.log('DOM fully loaded');
  
  // List of element IDs that should exist based on your HTML
  const expectedElements = [
      'navDashboard',
      'navUsers', 
      'navAssignments',
      'navCourses',
      'navCalendar',
      'navMessages',
      'logoutBtn',
      'addUserForm',
      'addUsername',
      'addEmail', 
      'addPassword',
      'addRole',
      'usersTable',
      'adminMessage',
      'addAssignmentForm',
      'assignmentTitle',
      'assignmentDescription',
      'assignmentDueDate',
      'assignmentCourse',
      'assignmentsTable',
      'assignmentMessage',
      'addCourseForm',
      'courseTitle',
      'courseDescription', 
      'courseInstructor',
      'coursesTable',
      'courseMessage',
      'adminCalendar',
      'messagesTable',
      'editCourseModal',
      'editCourseForm',
      'editCourseId',
      'editCourseTitle',
      'editCourseDescription',
      'editCourseInstructor',
      'editCourseMessage'
  ];
  
  // Check which elements exist
  expectedElements.forEach(id => {
      const element = document.getElementById(id);
      if (!element) {
          console.warn(`[ERROR] Missing element with ID: ${id}`);
      } else {
          console.log(`[OK] Found element with ID: ${id}`);
      }
  });
  
  // Function to safely add event listeners
  function safeAddEventListener(elementId, event, handler) {
      const element = document.getElementById(elementId);
      if (element) {
          element.addEventListener(event, handler);
          console.log(`[OK] Event listener added to ${elementId}`);
      } else {
          console.error(`[ERROR] Cannot add event listener to ${elementId} - element not found`);
      }
  }
  
  // Example usage:
  // safeAddEventListener('addUserForm', 'submit', handleAddUser);
  
  // You can also check for elements by other selectors
  function checkElement(selector, description) {
      const element = document.querySelector(selector);
      if (!element) {
          console.warn(`[ERROR] Missing: ${description} (${selector})`);
      } else {
          console.log(`[OK] Found: ${description}`);
      }
  }
  
  // Example checks for common selectors
  checkElement('.sidebar', 'Sidebar');
  checkElement('.section', 'Section elements');
  checkElement('#dashboardSection', 'Dashboard section');
});



// admin.js

// Ensure CONFIG is available
// If running in browser, make sure <script src="config.js"></script> is included before admin.js in admin.html

// Define the missing getRoleBadgeColor function
function getRoleBadgeColor(role) {
  switch(role.toLowerCase()) {
    case 'admin':
      return 'danger';
    case 'instructor':
      return 'warning';
    case 'student':
      return 'primary';
    default:
      return 'secondary';
  }
}

// Make it globally available
window.getRoleBadgeColor = getRoleBadgeColor;

document.addEventListener('DOMContentLoaded', () => {
  // Clear any existing messages when page loads
  setTimeout(() => {
    // Clear any alert dialogs or popups that might be showing
    const existingAlerts = document.querySelectorAll('.alert');
    existingAlerts.forEach(alert => alert.remove());
    
    // Clear any stored messages
    localStorage.removeItem('success_message');
    localStorage.removeItem('message');
    sessionStorage.removeItem('success_message');
    sessionStorage.removeItem('message');
  }, 100);

  // Check if logged in as admin
  const role = localStorage.getItem('lms_role');
  if (role !== 'admin') {
    window.location.href = 'login.html';
    return;
  }

  // Sidebar navigation logic
  const dashboardSection = document.getElementById('dashboardSection');
  const usersSection = document.getElementById('usersSection');
  const assignmentsSection = document.getElementById('assignmentsSection');
  const coursesSection = document.getElementById('coursesSection');
  const calendarSection = document.getElementById('calendarSection');
  const messagesSection = document.getElementById('messagesSection');
  const navDashboard = document.getElementById('navDashboard');
  const navUsers = document.getElementById('navUsers');
  const navAssignments = document.getElementById('navAssignments');
  const navCourses = document.getElementById('navCourses');
  const navCalendar = document.getElementById('navCalendar');
  const navMessages = document.getElementById('navMessages');
  let calendarInitialized = false;

  navDashboard.addEventListener('click', (e) => {
    e.preventDefault();
    dashboardSection.classList.add('active');
    usersSection.classList.remove('active');
    assignmentsSection.classList.remove('active');
    coursesSection.classList.remove('active');
    calendarSection.classList.remove('active');
    messagesSection.classList.remove('active');
    navDashboard.classList.add('active');
    navUsers.classList.remove('active');
    navAssignments.classList.remove('active');
    navCourses.classList.remove('active');
    navCalendar.classList.remove('active');
    navMessages.classList.remove('active');
  });

  navUsers.addEventListener('click', (e) => {
    e.preventDefault();
    dashboardSection.classList.remove('active');
    usersSection.classList.add('active');
    assignmentsSection.classList.remove('active');
    coursesSection.classList.remove('active');
    calendarSection.classList.remove('active');
    messagesSection.classList.remove('active');
    navDashboard.classList.remove('active');
    navUsers.classList.add('active');
    navAssignments.classList.remove('active');
    navCourses.classList.remove('active');
    navCalendar.classList.remove('active');
    navMessages.classList.remove('active');
    loadUsers();
  });

  navAssignments.addEventListener('click', (e) => {
    e.preventDefault();
    dashboardSection.classList.remove('active');
    usersSection.classList.remove('active');
    assignmentsSection.classList.add('active');
    coursesSection.classList.remove('active');
    calendarSection.classList.remove('active');
    messagesSection.classList.remove('active');
    navDashboard.classList.remove('active');
    navUsers.classList.remove('active');
    navAssignments.classList.add('active');
    navCourses.classList.remove('active');
    navCalendar.classList.remove('active');
    navMessages.classList.remove('active');
    loadAssignments();
  });

  navCourses.addEventListener('click', (e) => {
    e.preventDefault();
    dashboardSection.classList.remove('active');
    usersSection.classList.remove('active');
    assignmentsSection.classList.remove('active');
    coursesSection.classList.add('active');
    calendarSection.classList.remove('active');
    messagesSection.classList.remove('active');
    navDashboard.classList.remove('active');
    navUsers.classList.remove('active');
    navAssignments.classList.remove('active');
    navCourses.classList.add('active');
    navCalendar.classList.remove('active');
    navMessages.classList.remove('active');
    loadCourses();
  });

  navCalendar.addEventListener('click', (e) => {
    e.preventDefault();
    dashboardSection.classList.remove('active');
    usersSection.classList.remove('active');
    assignmentsSection.classList.remove('active');
    coursesSection.classList.remove('active');
    calendarSection.classList.add('active');
    messagesSection.classList.remove('active');
    navDashboard.classList.remove('active');
    navUsers.classList.remove('active');
    navAssignments.classList.remove('active');
    navCourses.classList.remove('active');
    navCalendar.classList.add('active');
    navMessages.classList.remove('active');
    if (!calendarInitialized) {
      const calendarEl = document.getElementById('adminCalendar');
      const calendar = new window.FullCalendar.Calendar(calendarEl, {
        initialView: 'dayGridMonth',
        height: 600,
        headerToolbar: {
          left: 'prev,next today',
          center: 'title',
          right: 'dayGridMonth,timeGridWeek,timeGridDay'
        },
        events: [] // You can load events here if you add backend support
      });
      calendar.render();
      calendarInitialized = true;
    }
  });

  navMessages.addEventListener('click', (e) => {
    e.preventDefault();
    dashboardSection.classList.remove('active');
    usersSection.classList.remove('active');
    assignmentsSection.classList.remove('active');
    coursesSection.classList.remove('active');
    calendarSection.classList.remove('active');
    messagesSection.classList.add('active');
    navDashboard.classList.remove('active');
    navUsers.classList.remove('active');
    navAssignments.classList.remove('active');
    navCourses.classList.remove('active');
    navCalendar.classList.remove('active');
    navMessages.classList.add('active');
    loadMessages();
  });

  // Default: show dashboard
  dashboardSection.classList.add('active');
  usersSection.classList.remove('active');
  assignmentsSection.classList.remove('active');
  coursesSection.classList.remove('active');
  calendarSection.classList.remove('active');
  messagesSection.classList.remove('active');
  navDashboard.classList.add('active');
  navUsers.classList.remove('active');
  navAssignments.classList.remove('active');
  navCourses.classList.remove('active');
  navCalendar.classList.remove('active');
  navMessages.classList.remove('active');

  // Add user form submission
  document.getElementById('addUserForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const username = document.getElementById('addUsername').value;
    const email = document.getElementById('addEmail').value;
    const password = document.getElementById('addPassword').value;
    const role = document.getElementById('addRole').value;
    const messageDiv = document.getElementById('adminMessage');
    messageDiv.textContent = '';

    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/users`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
        },
        body: JSON.stringify({ username, email, password, role })
      });
      const data = await res.json();
      if (data.success) {
        messageDiv.textContent = 'User added successfully!';
        messageDiv.className = 'alert alert-success';
        document.getElementById('addUserForm').reset();
        loadUsers();
      } else {
        messageDiv.textContent = data.message || 'Failed to add user.';
        messageDiv.className = 'alert alert-danger';
      }
    } catch (err) {
      messageDiv.textContent = 'Network error.';
      messageDiv.className = 'alert alert-danger';
    }
  });

  // Assignment add form
  document.getElementById('addAssignmentForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('assignmentTitle').value;
    const description = document.getElementById('assignmentDescription').value;
    const dueDate = document.getElementById('assignmentDueDate').value;
    const course = document.getElementById('assignmentCourse').value;
    const messageDiv = document.getElementById('assignmentMessage');
    messageDiv.textContent = '';
    try {
      const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/assignments`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
        },
        body: JSON.stringify({ title, description, dueDate, course })
      });
      const data = await res.json();
      if (data.success) {
        messageDiv.textContent = 'Assignment added successfully!';
        messageDiv.className = 'alert alert-success';
        document.getElementById('addAssignmentForm').reset();
        loadAssignments();
      } else {
        messageDiv.textContent = data.message || 'Failed to add assignment.';
        messageDiv.className = 'alert alert-danger';
      }
    } catch (err) {
      messageDiv.textContent = 'Network error.';
      messageDiv.className = 'alert alert-danger';
    }
  });

  // Logout
  document.getElementById('logoutBtn').addEventListener('click', () => {
    // First, completely clear any existing popups or dialogs
    // Remove any existing alerts, modals, or popups
    const existingModals = document.querySelectorAll('.modal, .alert, [role="alert"]');
    existingModals.forEach(modal => {
      if (modal.style) {
        modal.style.display = 'none';
      }
      modal.remove();
    });
    
    // Clear all possible message storage
    localStorage.clear();
    sessionStorage.clear();
    
    // Force close any browser alerts (though this is limited)
    window.focus();
    
    // Show ONLY logout successful message
    alert('Logout successful!');
    
    // Immediately redirect to login
    window.location.href = 'login.html';
  });

  // Initial load of users if users section is visible
  if (usersSection.classList.contains('active')) {
    loadUsers();
  }
});

async function loadUsers() {
  const tbody = document.querySelector('#usersTable tbody');
  tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/users`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      tbody.innerHTML = '';
      data.users.forEach(user => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${user.username}</td>
          <td>${user.email}</td>
          <td><span class="badge bg-${getRoleBadgeColor(user.role)}">${user.role}</span></td>
          <td>
            ${user.role !== 'admin' ? `<button class="btn btn-danger btn-sm" onclick="deleteUser('${user.username}')"><i class="bi bi-trash"></i> Delete</button>` : '<span class="text-muted">N/A</span>'}
          </td>
        `;
        tbody.appendChild(tr);
      });
    } else {
      tbody.innerHTML = `<tr><td colspan="4">${data.message || 'Failed to load users.'}</td></tr>`;
    }
  } catch (err) {
    console.error('Error loading users:', err);
    tbody.innerHTML = '<tr><td colspan="4">Network error.</td></tr>';
  }
}

async function loadAssignments() {
  const tbody = document.querySelector('#assignmentsTable tbody');
  tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/assignments`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      tbody.innerHTML = '';
      data.assignments.forEach(assignment => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${assignment.title}</td>
          <td>${assignment.description}</td>
          <td>${new Date(assignment.dueDate).toLocaleDateString()}</td>
          <td>${assignment.course}</td>
          <td><button class="btn btn-danger btn-sm" onclick="deleteAssignment('${assignment._id}')"><i class="bi bi-trash"></i> Delete</button></td>
        `;
        tbody.appendChild(tr);
      });
    } else {
      tbody.innerHTML = `<tr><td colspan="5">${data.message || 'Failed to load assignments.'}</td></tr>`;
    }
  } catch (err) {
    console.error('Error loading assignments:', err);
    tbody.innerHTML = '<tr><td colspan="5">Network error.</td></tr>';
  }
}

window.deleteUser = async function(username) {
  if (!confirm('Are you sure you want to delete this user?')) return;
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/users/${username}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      loadUsers();
    } else {
      alert(data.message || 'Failed to delete user.');
    }
  } catch (err) {
    console.error('Error deleting user:', err);
    alert('Network error.');
  }
}

window.deleteAssignment = async function(id) {
  if (!confirm('Are you sure you want to delete this assignment?')) return;
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/assignments/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      loadAssignments();
    } else {
      alert(data.message || 'Failed to delete assignment.');
    }
  } catch (err) {
    console.error('Error deleting assignment:', err);
    alert('Network error.');
  }
}

async function loadCourses() {
  const tbody = document.querySelector('#coursesTable tbody');
  tbody.innerHTML = '<tr><td colspan="4">Loading...</td></tr>';
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/courses`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      tbody.innerHTML = '';
      data.courses.forEach(course => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${course.title}</td>
          <td>${course.description}</td>
          <td>${course.instructor}</td>
          <td>
            <button class="btn btn-primary btn-sm me-2" onclick="editCourseModal('${course._id}', '${encodeURIComponent(course.title)}', '${encodeURIComponent(course.description)}', '${encodeURIComponent(course.instructor)}')"><i class="bi bi-pencil"></i> Edit</button>
            <button class="btn btn-danger btn-sm" onclick="deleteCourse('${course._id}')"><i class="bi bi-trash"></i> Delete</button>
          </td>
        `;
        tbody.appendChild(tr);
      });
    } else {
      tbody.innerHTML = `<tr><td colspan="4">${data.message || 'Failed to load courses.'}</td></tr>`;
    }
  } catch (err) {
    console.error('Error loading courses:', err);
    tbody.innerHTML = '<tr><td colspan="4">Network error.</td></tr>';
  }
}

window.editCourseModal = function(id, title, description, instructor) {
  document.getElementById('editCourseId').value = id;
  document.getElementById('editCourseTitle').value = decodeURIComponent(title);
  document.getElementById('editCourseDescription').value = decodeURIComponent(description);
  document.getElementById('editCourseInstructor').value = decodeURIComponent(instructor);
  document.getElementById('editCourseMessage').textContent = '';
  const modal = new bootstrap.Modal(document.getElementById('editCourseModal'));
  modal.show();
}

document.getElementById('editCourseForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  const id = document.getElementById('editCourseId').value;
  const title = document.getElementById('editCourseTitle').value;
  const description = document.getElementById('editCourseDescription').value;
  const instructor = document.getElementById('editCourseInstructor').value;
  const messageDiv = document.getElementById('editCourseMessage');
  messageDiv.textContent = '';
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/courses/${id}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      },
      body: JSON.stringify({ title, description, instructor })
    });
    const data = await res.json();
    if (data.success) {
      messageDiv.textContent = 'Course updated successfully!';
      messageDiv.className = 'alert alert-success';
      loadCourses();
      setTimeout(() => {
        bootstrap.Modal.getInstance(document.getElementById('editCourseModal')).hide();
      }, 800);
    } else {
      messageDiv.textContent = data.message || 'Failed to update course.';
      messageDiv.className = 'alert alert-danger';
    }
  } catch (err) {
    console.error('Error updating course:', err);
    messageDiv.textContent = 'Network error.';
    messageDiv.className = 'alert alert-danger';
  }
});

window.deleteCourse = async function(id) {
  if (!confirm('Are you sure you want to delete this course?')) return;
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/courses/${id}`, {
      method: 'DELETE',
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      loadCourses();
    } else {
      alert(data.message || 'Failed to delete course.');
    }
  } catch (err) {
    console.error('Error deleting course:', err);
    alert('Network error.');
  }
}

async function loadMessages() {
  const tbody = document.querySelector('#messagesTable tbody');
  tbody.innerHTML = '<tr><td colspan="5">Loading...</td></tr>';
  try {
    const res = await fetch(`${CONFIG.API_BASE_URL}/api/admin/messages`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    if (data.success) {
      tbody.innerHTML = '';
      data.messages.forEach(msg => {
        const tr = document.createElement('tr');
        tr.innerHTML = `
          <td>${msg.name}</td>
          <td>${msg.email}</td>
          <td>${msg.role}</td>
          <td>${msg.message}</td>
          <td>${new Date(msg.date).toLocaleString()}</td>
        `;
        tbody.appendChild(tr);
      });
    } else {
      tbody.innerHTML = `<tr><td colspan="5">${data.message || 'Failed to load messages.'}</td></tr>`;
    }
  } catch (err) {
    console.error('Error loading messages:', err);
    tbody.innerHTML = '<tr><td colspan="5">Network error.</td></tr>';
  }
}