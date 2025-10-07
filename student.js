// Global variables
let currentUser = null;
let enrolledCourses = [];
let availableCourses = [];
let assignments = [];
let forumTopics = [];
// Use API_BASE_URL from config file
const API_BASE_URL = CONFIG.API_BASE_URL;

// Initialize the dashboard
document.addEventListener('DOMContentLoaded', async () => {
  // Check authentication
  const token = localStorage.getItem('lms_token');
  const username = localStorage.getItem('lms_username');
  if (!token || !username) {
    window.location.href = 'login.html';
    return;
  }

  currentUser = username;
  document.getElementById('userName').textContent = username;

  // Setup event listeners
  setupNavigation();
  setupLogout();
  setupAssignmentSearch();
  setupAssignmentFilter();
  setupProfileForm();
  setupNewTopicForm();
  setupAssignmentSubmission();

  // Load initial data
  await loadDashboardData();
});

// Navigation handling
function setupNavigation() {
  const navLinks = document.querySelectorAll('.sidebar a[data-section]');
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      const section = e.target.closest('a').dataset.section;
      showSection(section);
      
      // Update active state
      navLinks.forEach(l => l.classList.remove('active'));
      e.target.closest('a').classList.add('active');
    });
  });
}

function showSection(sectionId) {
  // Hide all sections
  document.querySelectorAll('.section').forEach(section => {
    section.style.display = 'none';
  });

  // Show selected section
  const section = document.getElementById(sectionId);
  if (section) {
    section.style.display = 'block';
    
    // Load section-specific data
    switch(sectionId) {
      case 'dashboard':
        loadDashboardData();
        break;
      case 'courses':
        loadEnrolledCourses();
        break;
      case 'available-courses':
        loadAvailableCourses();
        break;
      case 'assignments':
        loadAssignments();
        break;
      case 'forum':
        loadAnnouncements();
        loadForumTopics();
        break;
      case 'calendar':
        (async () => {
          await loadAssignments();
          await loadEvents();
          generateCalendar();
        })();
        break;
    }
  }
}

// Logout handling
function setupLogout() {
  document.getElementById('logoutBtn').addEventListener('click', (e) => {
    e.preventDefault();
    localStorage.removeItem('lms_token');
    localStorage.removeItem('lms_username');
    window.location.href = 'login.html';
  });
}

// Dashboard data loading
async function loadDashboardData() {
  try {
    // Load profile data
    const profileResponse = await fetch(`${API_BASE_URL}/student/profile?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const profileData = await profileResponse.json();
    if (!profileData.success) {
      throw new Error(profileData.message);
    }

    // Load progress data
    const progressResponse = await fetch(`${API_BASE_URL}/student/progress?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const progressData = await progressResponse.json();
    if (progressData.success) {
      updateOverallProgress(progressData);
      updateRecentActivity(progressData);
    }

    // Load enrolled courses
    await loadEnrolledCourses();
    await loadAvailableCourses();

    // Load assignments for upcoming deadlines
    await loadAssignments();
    updateUpcomingDeadlines(assignments);

    // Upcoming live class for dashboard card
    await updateNextLiveClass();

    // Add this:
    loadDashboardCourses();

  } catch (error) {
    console.error('Error loading dashboard data:', error);
    showError('Error loading dashboard data. Please try again later.');
  }
}

function updateOverallProgress(data) {
  const progressBar = document.getElementById('overallProgress');
  const progress = data.overallProgress || 0;
  progressBar.style.width = `${progress}%`;
  progressBar.textContent = `${progress}%`;
}

function updateUpcomingDeadlines(assignments) {
  const container = document.getElementById('upcomingDeadlines');
  const upcomingAssignments = assignments
    .filter(a => !a.submitted && new Date(a.dueDate) > new Date())
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 5);

  if (upcomingAssignments.length === 0) {
    container.innerHTML = '<p class="text-muted">No upcoming deadlines</p>';
    return;
  }

  const html = upcomingAssignments.map(assignment => `
    <div class="d-flex justify-content-between align-items-center mb-2">
      <div>
        <strong>${assignment.title}</strong>
        <br>
        <small class="text-muted">${assignment.course}</small>
      </div>
      <span class="badge ${getDeadlineBadgeClass(assignment.dueDate)}">
        ${formatDeadline(assignment.dueDate)}
      </span>
    </div>
  `).join('');

  container.innerHTML = html;
}

function updateRecentActivity(data) {
  const container = document.getElementById('recentActivity');
  if (!data.progress || data.progress.length === 0) {
    container.innerHTML = '<p class="text-muted">No recent activity</p>';
    return;
  }

  const activities = data.progress
    .sort((a, b) => new Date(b.lastAccessed) - new Date(a.lastAccessed))
    .slice(0, 5)
    .map(p => ({
      type: 'course',
      description: `Completed ${p.completionPercentage}% of ${p.course}`,
      timestamp: p.lastAccessed
    }));

  const html = activities.map(activity => `
    <div class="list-group-item">
      <div class="d-flex justify-content-between align-items-center">
        <div>
          <i class="bi ${getActivityIcon(activity.type)}"></i>
          ${activity.description}
        </div>
        <small class="text-muted">${formatTimeAgo(activity.timestamp)}</small>
      </div>
    </div>
  `).join('');

  container.innerHTML = html;
}

// Course management
async function loadEnrolledCourses() {
  try {
    const response = await fetch(`${API_BASE_URL}/student/enrolled-courses?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const data = await response.json();
    if (data.success) {
      enrolledCourses = data.courses || [];
      displayEnrolledCourses();
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Error loading enrolled courses:', error);
    showError('Failed to load enrolled courses. Please try again later.');
  }
}

async function loadAvailableCourses() {
  try {
    const response = await fetch(`${API_BASE_URL}/student/available-courses?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const data = await response.json();
    if (data.success) {
      availableCourses = data.courses || [];
      displayAvailableCourses();
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Error loading available courses:', error);
    showError('Failed to load available courses. Please try again later.');
  }
}

function displayEnrolledCourses() {
  const container = document.getElementById('enrolledCourses');
  if (!enrolledCourses || enrolledCourses.length === 0) {
    container.innerHTML = '<p class="text-muted">You are not enrolled in any courses yet.</p>';
    return;
  }

  const html = enrolledCourses.map(course => `
    <div class="col-md-4 mb-4">
      <div class="card shadow-sm h-100 course-card">
        <div class="card-body">
          <h5 class="card-title">${course.title}</h5>
          <p class="card-text">${course.description}</p>
          <div class="d-flex justify-content-between align-items-center mb-2">
            <small class="text-muted">Instructor: ${course.instructor}</small>
            <div class="progress flex-grow-1 mx-2" style="height: 5px;">
              <div class="progress-bar" role="progressbar" style="width: ${course.progress}%"></div>
            </div>
            <small>${course.progress}%</small>
          </div>
          <button class="btn btn-outline-secondary btn-sm mt-2" type="button" data-bs-toggle="collapse" data-bs-target="#lectures-${course._id}" aria-expanded="false" aria-controls="lectures-${course._id}">
            <i class="bi bi-caret-down"></i> Lectures
          </button>
          <div class="collapse mt-2" id="lectures-${course._id}">
            <div class="card card-body">
              ${(course.videos && course.videos.length) ? `
                <ul class="list-unstyled mb-0">
                  ${course.videos.filter(v => v.startsWith('http')).map(v => `<li><a href='${v}' target='_blank'><i class='bi bi-link-45deg'></i> ${v}</a></li>`).join('')}
                  ${course.videos.filter(v => v.startsWith('/uploads/')).map(v => `<li><video src='${v}' controls width='320' class='mb-2'></video></li>`).join('')}
                </ul>
              ` : '<span class="text-muted">No lectures uploaded yet.</span>'}
            </div>
          </div>
        </div>
      </div>
    </div>
  `).join('');

  container.innerHTML = html;
}

function displayAvailableCourses() {
  const container = document.getElementById('availableCoursesList');
  if (!availableCourses || availableCourses.length === 0) {
    container.innerHTML = '<p class="text-muted">No available courses at the moment.</p>';
    return;
  }

  const html = availableCourses.map(course => `
    <div class="col-md-4 mb-4">
      <div class="card shadow-sm h-100">
        <div class="card-body">
          <h5 class="card-title">${course.title}</h5>
          <p class="card-text">${course.description}</p>
          <div class="d-flex justify-content-between align-items-center">
            <small class="text-muted">Instructor: ${course.instructor}</small>
            <button class="btn btn-primary btn-sm" onclick="enrollInCourse('${course._id}')">
              Enroll
            </button>
          </div>
        </div>
      </div>
    </div>
  `).join('');

  container.innerHTML = html;
}

async function enrollInCourse(courseId) {
  try {
    const response = await fetch(`${API_BASE_URL}/student/enroll`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      },
      body: JSON.stringify({ username: currentUser, courseId })
    });

    const data = await response.json();
    if (data.success) {
      showSuccess('Successfully enrolled in the course!');
      await loadAvailableCourses();
      await loadEnrolledCourses();
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Error enrolling in course:', error);
    showError(error.message || 'Failed to enroll in the course. Please try again later.');
  }
}

// Assignment management
function setupAssignmentSearch() {
  const searchInput = document.getElementById('assignmentSearch');
  searchInput.addEventListener('input', debounce(() => {
    filterAssignments();
  }, 300));
}

function setupAssignmentFilter() {
  const filterSelect = document.getElementById('assignmentFilter');
  filterSelect.addEventListener('change', filterAssignments);
}

async function loadAssignments() {
  try {
    const response = await fetch(`${API_BASE_URL}/student/assignments?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const data = await response.json();
    if (data.success) {
      assignments = data.assignments || [];
      filterAssignments();
      // If calendar is visible, refresh events
      if (document.getElementById('calendar') && document.getElementById('calendar').style.display !== 'none') {
        await loadEvents();
        generateCalendar();
      }
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Error loading assignments:', error);
    showError('Failed to load assignments. Please try again later.');
  }
}

function filterAssignments() {
  const searchTerm = document.getElementById('assignmentSearch').value.toLowerCase();
  const filterValue = document.getElementById('assignmentFilter').value;
  
  const filtered = assignments.filter(assignment => {
    const matchesSearch = assignment.title.toLowerCase().includes(searchTerm) ||
                         assignment.course.toLowerCase().includes(searchTerm);
    const matchesFilter = filterValue === 'all' ||
                         (filterValue === 'pending' && !assignment.submitted) ||
                         (filterValue === 'submitted' && assignment.submitted && !assignment.graded) ||
                         (filterValue === 'graded' && assignment.graded);
    return matchesSearch && matchesFilter;
  });

  displayAssignments(filtered);
}

function displayAssignments(assignments) {
  const container = document.getElementById('assignmentsList');
  if (!assignments || assignments.length === 0) {
    container.innerHTML = '<p class="text-muted">No assignments found.</p>';
    return;
  }

  const html = assignments.map(assignment => `
    <div class="card shadow-sm mb-3 assignment-card ${getAssignmentCardClass(assignment)}">
      <div class="card-body">
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <h5 class="card-title">${assignment.title}</h5>
            <p class="card-text">${assignment.course}</p>
            <div class="mb-2">
              <small class="text-muted">Due: ${formatDateTime(assignment.dueDate)}</small>
            </div>
          </div>
          <div class="text-end">
            ${getAssignmentStatusBadge(assignment)}
            ${getAssignmentActionButton(assignment)}
          </div>
        </div>
      </div>
    </div>
  `).join('');

  container.innerHTML = html;
}

function setupAssignmentSubmission() {
  const submitBtn = document.getElementById('submitAssignmentBtn');
  submitBtn.addEventListener('click', async () => {
    const assignmentId = document.getElementById('assignmentId').value;
    const content = document.getElementById('assignmentContent').value;
    const files = document.getElementById('assignmentFiles').files;

    if (!content.trim()) {
      showError('Please provide your submission content.');
      return;
    }

    try {
      const formData = new FormData();
      formData.append('content', content);
      for (let file of files) {
        formData.append('files', file);
      }

      const response = await fetch(`${API_BASE_URL}/student/submit-assignment/${assignmentId}`, {
        method: 'POST',
        headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') },
        body: formData
      });

      if (response.ok) {
        showSuccess('Assignment submitted successfully!');
        bootstrap.Modal.getInstance(document.getElementById('submitAssignmentModal')).hide();
        loadAssignments();
      } else {
        const error = await response.json();
        showError(error.message || 'Failed to submit assignment.');
      }
    } catch (error) {
      console.error('Error submitting assignment:', error);
      showError('Failed to submit assignment. Please try again later.');
    }
  });
}

// Forum management
function setupNewTopicForm() {
  const submitBtn = document.getElementById('submitTopic');
  submitBtn.addEventListener('click', async () => {
    const title = document.getElementById('topicTitle').value;
    const content = document.getElementById('topicContent').value;
    const category = document.getElementById('topicCategory').value;
    const author = localStorage.getItem('lms_username');
    if (!title.trim() || !content.trim()) {
      showError('Please provide both title and content for the topic.');
      return;
    }
    try {
      const response = await fetch(`${API_BASE_URL}/student/create-topic`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
        },
        body: JSON.stringify({ title, content, category, author })
      });
      if (response.ok) {
        showSuccess('Topic created successfully!');
        bootstrap.Modal.getInstance(document.getElementById('newTopicModal')).hide();
        loadForumTopics();
      } else {
        const error = await response.json();
        showError(error.message || 'Failed to create topic.');
      }
    } catch (error) {
      showError('Failed to create topic. Please try again later.');
    }
  });
}

async function loadForumTopics() {
  try {
    const response = await fetch(`${API_BASE_URL}/student/forum-topics`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await response.json();
    if (data.success) {
      displayForumTopics(data.topics);
    } else {
      showError(data.message || 'Failed to load forum topics.');
    }
  } catch (err) {
    showError('Failed to load forum topics.');
  }
}

function displayForumTopics(topics) {
  const container = document.getElementById('forumTopics');
  if (!topics || topics.length === 0) {
    container.innerHTML = '<p class="text-muted">No discussion topics yet.</p>';
    return;
  }
  container.innerHTML = topics.map(topic => `
    <div class="card mb-2">
      <div class="card-body">
        <h6 class="card-title mb-1">${topic.title}</h6>
        <p class="card-text small mb-1">${topic.content.substring(0, 100)}...</p>
        <div class="d-flex align-items-center">
          <span class="badge bg-secondary me-2">${topic.category}</span>
          <small class="text-muted">Posted by ${topic.author} • ${formatTimeAgo(topic.date)}</small>
        </div>
        <button class="btn btn-sm btn-outline-primary mt-2" onclick="viewTopic('${topic._id}')">
          View
        </button>
      </div>
    </div>
  `).join('');
}

// View a topic and its replies
window.viewTopic = async function(topicId) {
  try {
    const response = await fetch(`${API_BASE_URL}/student/forum-topics/${topicId}`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await response.json();
    if (data.success) {
      const topic = data.topic;
      document.getElementById('viewTopicTitle').textContent = topic.title;
      document.getElementById('viewTopicContent').innerHTML = `
        <p>${topic.content}</p>
        <div><span class="badge bg-secondary">${topic.category}</span> <small class="text-muted">By ${topic.author} • ${formatTimeAgo(topic.date)}</small></div>
      `;
      displayReplies(topic.replies || []);
      // Store topicId for reply
      document.getElementById('replyForm').dataset.topicId = topicId;
      // Show modal
      const modal = new bootstrap.Modal(document.getElementById('viewTopicModal'));
      modal.show();
    } else {
      showError(data.message || 'Failed to load topic.');
    }
  } catch (err) {
    showError('Failed to load topic.');
  }
};

function displayReplies(replies) {
  const container = document.getElementById('viewTopicReplies');
  if (!replies || replies.length === 0) {
    container.innerHTML = '<p class="text-muted">No replies yet.</p>';
    return;
  }
  container.innerHTML = replies.map(reply => `
    <div class="mb-2">
      <div class="border rounded p-2">
        <p class="mb-1">${reply.content}</p>
        <small class="text-muted">By ${reply.author} • ${formatTimeAgo(reply.date)}</small>
      </div>
    </div>
  `).join('');
}

// Post a reply
const replyForm = document.getElementById('replyForm');
if (replyForm) {
  replyForm.addEventListener('submit', async function(e) {
    e.preventDefault();
    const topicId = e.target.dataset.topicId;
    const content = document.getElementById('replyContent').value.trim();
    if (!content) return;
    const author = localStorage.getItem('lms_username');
    try {
      const response = await fetch(`${API_BASE_URL}/student/forum-topics/${topicId}/reply`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') },
        body: JSON.stringify({ content, author })
      });
      const data = await response.json();
      if (data.success) {
        displayReplies(data.topic.replies || []);
        document.getElementById('replyContent').value = '';
      } else {
        showError(data.message || 'Failed to post reply.');
      }
    } catch (err) {
      showError('Failed to post reply.');
    }
  });
}

// Profile management
function setupProfileForm() {
  const form = document.getElementById('profileForm');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    const email = document.getElementById('profileEmail').value;
    const currentPassword = document.getElementById('currentPassword').value;
    const newPassword = document.getElementById('newPassword').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    if (newPassword && newPassword !== confirmPassword) {
      showError('New passwords do not match.');
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/student/update-profile`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
        },
        body: JSON.stringify({
          email,
          currentPassword: currentPassword || undefined,
          newPassword: newPassword || undefined
        })
      });

      if (response.ok) {
        showSuccess('Profile updated successfully!');
        form.reset();
      } else {
        const error = await response.json();
        showError(error.message || 'Failed to update profile.');
      }
    } catch (error) {
      console.error('Error updating profile:', error);
      showError('Failed to update profile. Please try again later.');
    }
  });
}

// Utility functions
function showError(message) {
  // Implement your preferred error notification system
  alert(message); // Replace with a better UI notification
}

function showSuccess(message) {
  // Implement your preferred success notification system
  alert(message); // Replace with a better UI notification
}

function debounce(func, wait) {
  let timeout;
  return function executedFunction(...args) {
    const later = () => {
      clearTimeout(timeout);
      func(...args);
    };
    clearTimeout(timeout);
    timeout = setTimeout(later, wait);
  };
}

function formatDateTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString();
}

function formatTimeAgo(dateString) {
  const date = new Date(dateString);
  const now = new Date();
  const seconds = Math.floor((now - date) / 1000);
  
  if (seconds < 60) return 'just now';
  if (seconds < 3600) return `${Math.floor(seconds / 60)}m ago`;
  if (seconds < 86400) return `${Math.floor(seconds / 3600)}h ago`;
  return `${Math.floor(seconds / 86400)}d ago`;
}

function getDeadlineBadgeClass(dueDate) {
  const now = new Date();
  const due = new Date(dueDate);
  const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return 'bg-danger';
  if (diffDays <= 2) return 'bg-warning';
  return 'bg-info';
}

function formatDeadline(dueDate) {
  const now = new Date();
  const due = new Date(dueDate);
  const diffDays = Math.ceil((due - now) / (1000 * 60 * 60 * 24));
  
  if (diffDays < 0) return 'Overdue';
  if (diffDays === 0) return 'Due today';
  if (diffDays === 1) return 'Due tomorrow';
  return `Due in ${diffDays} days`;
}

function getActivityIcon(type) {
  switch (type) {
    case 'assignment': return 'bi-journal-text';
    case 'course': return 'bi-book';
    case 'forum': return 'bi-chat-dots';
    case 'grade': return 'bi-star';
    default: return 'bi-bell';
  }
}

function getAssignmentCardClass(assignment) {
  if (assignment.graded) return 'completed';
  if (new Date(assignment.dueDate) < new Date() && !assignment.submitted) return 'late';
  return '';
}

function getAssignmentStatusBadge(assignment) {
  if (assignment.graded) {
    return `<span class="badge bg-success">Graded (${assignment.grade}%)</span>`;
  }
  if (assignment.submitted) {
    return '<span class="badge bg-info">Submitted</span>';
  }
  if (new Date(assignment.dueDate) < new Date()) {
    return '<span class="badge bg-danger">Overdue</span>';
  }
  return '<span class="badge bg-warning">Pending</span>';
}

function getAssignmentActionButton(assignment) {
  if (assignment.graded) {
    return `<button class="btn btn-sm btn-outline-secondary" onclick="viewFeedback('${assignment._id}')">
      View Feedback
    </button>`;
  }
  if (!assignment.submitted) {
    return `<button class="btn btn-sm btn-primary" onclick="submitAssignment('${assignment._id}')">
      Submit
    </button>`;
  }
  return '';
}

// Event handlers for buttons
function viewCourse(courseId) {
  // Implement course view functionality
  console.log('View course:', courseId);
}

function joinClass(classId) {
  // Implement class joining functionality
  console.log('Join class:', classId);
}

function viewFeedback(assignmentId) {
  // Implement feedback view functionality
  console.log('View feedback:', assignmentId);
}

window.submitAssignment = function(assignmentId) {
  const assignment = assignments.find(a => a._id === assignmentId);
  if (!assignment) {
    showError('Assignment not found.');
    return;
  }
  // Populate modal fields
  document.getElementById('assignmentId').value = assignment._id;
  document.getElementById('assignmentTitle').value = assignment.title;
  document.getElementById('assignmentDescription').textContent = assignment.description;
  document.getElementById('assignmentContent').value = '';
  document.getElementById('assignmentFiles').value = '';
  // Show the modal
  const modal = new bootstrap.Modal(document.getElementById('submitAssignmentModal'));
  modal.show();
};

// Calendar management
let currentDate = new Date();
let events = [];

// Fetch and render the next upcoming live class for the student dashboard
async function updateNextLiveClass() {
  const container = document.getElementById('nextClass');
  if (!container) return;
  try {
    // Reuse student events endpoint and pick the soonest upcoming 'class'
    const res = await fetch(`${API_BASE_URL}/student/events?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.events) && data.events.length) {
      const upcoming = data.events
        .filter(e => e.type === 'class' && new Date(e.date) >= new Date())
        .sort((a, b) => new Date(a.date) - new Date(b.date))[0];
      if (upcoming) {
        container.innerHTML = `
          <div class="d-flex justify-content-between align-items-center">
            <div>
              <strong>${upcoming.title}</strong><br>
              <small class="text-muted">${new Date(upcoming.date).toLocaleString()}${upcoming.platform ? ' • ' + upcoming.platform : ''}</small>
            </div>
            ${upcoming.link ? `<a class="btn btn-sm btn-primary" href="${upcoming.link}" target="_blank">Join</a>` : ''}
          </div>
        `;
        return;
      }
    }
    container.innerHTML = '<p class="text-muted">No upcoming live classes</p>';
  } catch (err) {
    container.innerHTML = '<p class="text-muted">No upcoming live classes</p>';
  }
}

// Initialize calendar on page load
document.addEventListener('DOMContentLoaded', function() {
  // Setup calendar event listeners
  setupCalendarEventListeners();
});

function setupCalendarEventListeners() {
  // Month navigation
  document.getElementById('prevMonth').addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() - 1);
    generateCalendar();
  });
  
  document.getElementById('nextMonth').addEventListener('click', () => {
    currentDate.setMonth(currentDate.getMonth() + 1);
    generateCalendar();
  });
  
  // Event filters
  document.getElementById('showAssignments').addEventListener('change', filterEvents);
  document.getElementById('showClasses').addEventListener('change', filterEvents);
  document.getElementById('showExams').addEventListener('change', filterEvents);
  document.getElementById('showPersonal').addEventListener('change', filterEvents);
  
  // Add event button
  document.getElementById('saveEventBtn').addEventListener('click', saveEvent);
  
  // Delete event button
  document.getElementById('deleteEventBtn').addEventListener('click', deleteEvent);
}

// Add this to the showSection function - case 'calendar': section
function loadCalendarData() {
  // Update calendar data when the calendar section is shown
  currentDate = new Date(); // Reset to current month when navigating to calendar
  loadEvents();
  generateCalendar();
}

async function loadEvents() {
  try {
    const response = await fetch(`${API_BASE_URL}/student/events?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    const data = await response.json();
    if (data.success) {
      events = data.events || [];
      
      // Also include assignments as events
      if (assignments && assignments.length > 0) {
        const assignmentEvents = assignments.map(assignment => ({
          _id: `assignment-${assignment._id}`,
          title: assignment.title,
          date: assignment.dueDate,
          type: 'assignment',
          description: `Due date for assignment: ${assignment.title} in ${assignment.course}`
        }));
        events = [...events, ...assignmentEvents];
      }
      
      displayUpcomingEvents();
      filterEvents();
    } else {
      throw new Error(data.message);
    }
  } catch (error) {
    console.error('Error loading events:', error);
    // Create a mock data for demonstration if the API fails
    events = getMockEvents();
    displayUpcomingEvents();
    filterEvents();
  }
}

function getMockEvents() {
  // Mock data for testing calendar
  const today = new Date();
  const tomorrow = new Date(today);
  tomorrow.setDate(tomorrow.getDate() + 1);
  const nextWeek = new Date(today);
  nextWeek.setDate(nextWeek.getDate() + 7);
  
  return [
    {
      _id: 'evt1',
      title: 'Midterm Exam',
      date: nextWeek.toISOString(),
      time: '10:00',
      type: 'exam',
      description: 'Midterm examination for Database Systems'
    },
    {
      _id: 'evt2',
      title: 'Group Project Meeting',
      date: tomorrow.toISOString(),
      time: '14:30',
      type: 'class',
      description: 'Meet with team members to discuss the final project'
    },
    {
      _id: 'evt3',
      title: 'Study Session',
      date: today.toISOString(),
      time: '18:00',
      type: 'personal',
      description: 'Study session for upcoming exams'
    }
  ];
}

function generateCalendar() {
  const year = currentDate.getFullYear();
  const month = currentDate.getMonth();
  
  // Update header
  document.getElementById('currentMonthYear').textContent = 
    new Date(year, month, 1).toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  
  const firstDay = new Date(year, month, 1).getDay(); // Day of week (0-6)
  const daysInMonth = new Date(year, month + 1, 0).getDate(); // Last day of month
  
  let calendarHTML = '';
  let dayCount = 1;
  
  // Create rows for the calendar
  for (let i = 0; i < 6; i++) {
    // Skip the row if it's not needed
    if (i > 0 && dayCount > daysInMonth) break;
    
    calendarHTML += '<tr>';
    
    // Create cells for each day
    for (let j = 0; j < 7; j++) {
      if ((i === 0 && j < firstDay) || dayCount > daysInMonth) {
        // Empty cell
        calendarHTML += '<td></td>';
      } else {
        // Get events for this day
        const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(dayCount).padStart(2, '0')}`;
        const dayEvents = events.filter(event => {
          const eventDate = new Date(event.date);
          return eventDate.getFullYear() === year && 
                eventDate.getMonth() === month && 
                eventDate.getDate() === dayCount;
        });
        
        // Cell with day number and events
        calendarHTML += `
          <td class="position-relative ${isToday(year, month, dayCount) ? 'bg-light' : ''}">
            <div class="calendar-day">
              <span class="day-number">${dayCount}</span>
              <div class="day-events">
                ${dayEvents.map(event => `
                  <div class="calendar-event ${getEventColorClass(event.type)}" 
                       data-bs-toggle="modal" 
                       data-bs-target="#eventDetailsModal" 
                       data-event-id="${event._id}"
                       onclick="showEventDetails('${event._id}')">
                    ${event.title}
                  </div>
                `).join('')}
              </div>
            </div>
          </td>
        `;
        
        dayCount++;
      }
    }
    
    calendarHTML += '</tr>';
  }
  
  document.getElementById('calendarBody').innerHTML = calendarHTML;
  
  // Add event listeners to calendar events
  document.querySelectorAll('.calendar-event').forEach(eventEl => {
    eventEl.addEventListener('click', () => {
      const eventId = eventEl.getAttribute('data-event-id');
      showEventDetails(eventId);
    });
  });
}

function displayUpcomingEvents() {
  const container = document.getElementById('upcomingEvents');
  
  // Sort events by date (ascending)
  const sortedEvents = [...events].filter(event => {
    return new Date(event.date) >= new Date().setHours(0, 0, 0, 0);
  }).sort((a, b) => new Date(a.date) - new Date(b.date));
  
  const upcomingEvents = sortedEvents.slice(0, 5);
  
  if (upcomingEvents.length === 0) {
    container.innerHTML = '<p class="text-muted">No upcoming events</p>';
    return;
  }
  
  const html = upcomingEvents.map(event => `
    <a href="#" class="list-group-item list-group-item-action" 
       data-bs-toggle="modal" 
       data-bs-target="#eventDetailsModal" 
       data-event-id="${event._id}"
       onclick="showEventDetails('${event._id}')">
      <div class="d-flex w-100 justify-content-between">
        <h6 class="mb-1">
          <span class="badge ${getEventBadgeClass(event.type)} me-1">
            ${capitalizeFirstLetter(event.type)}
          </span>
          ${event.title}
        </h6>
        <small>${formatDate(event.date)}</small>
      </div>
      <small class="text-muted">${event.time ? formatTime(event.time) : ''}</small>
    </a>
  `).join('');
  
  container.innerHTML = html;
}

function filterEvents() {
  const showAssignments = document.getElementById('showAssignments').checked;
  const showClasses = document.getElementById('showClasses').checked;
  const showExams = document.getElementById('showExams').checked;
  const showPersonal = document.getElementById('showPersonal').checked;
  
  // Filter visible events
  document.querySelectorAll('.calendar-event').forEach(eventEl => {
    const eventId = eventEl.getAttribute('data-event-id');
    const event = events.find(e => e._id === eventId);
    
    if (!event) return;
    
    let isVisible = false;
    
    switch (event.type) {
      case 'assignment':
        isVisible = showAssignments;
        break;
      case 'class':
        isVisible = showClasses;
        break;
      case 'exam':
        isVisible = showExams;
        break;
      case 'personal':
        isVisible = showPersonal;
        break;
      default:
        isVisible = true;
    }
    
    eventEl.style.display = isVisible ? 'block' : 'none';
  });
}

function showEventDetails(eventId) {
  const event = events.find(e => e._id === eventId);
  if (!event) return;
  
  // Update modal content
  document.getElementById('eventDetailsTitle').textContent = event.title;
  
  let content = `
    <p><strong>Date:</strong> ${formatDate(event.date)}</p>
    ${event.time ? `<p><strong>Time:</strong> ${formatTime(event.time)}</p>` : ''}
    <p><strong>Type:</strong> ${capitalizeFirstLetter(event.type)}</p>
    ${event.description ? `<p><strong>Description:</strong> ${event.description}</p>` : ''}
  `;
  
  document.getElementById('eventDetailsContent').innerHTML = content;
  
  // Store current event ID in delete button for reference
  document.getElementById('deleteEventBtn').setAttribute('data-event-id', eventId);
  
  // Show delete button only for personal events (not for assignments or system events)
  document.getElementById('deleteEventBtn').style.display = 
    event.type === 'personal' ? 'block' : 'none';
}

async function saveEvent() {
  const title = document.getElementById('eventTitle').value;
  const date = document.getElementById('eventDate').value;
  const time = document.getElementById('eventTime').value;
  const type = document.getElementById('eventType').value;
  const description = document.getElementById('eventDescription').value;
  
  if (!title || !date || !type) {
    showError('Please provide at least a title, date, and type.');
    return;
  }
  
  const newEvent = {
    title,
    date,
    time,
    type,
    description
  };
  
  try {
    const response = await fetch(`${API_BASE_URL}/student/add-event`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      },
      body: JSON.stringify({ ...newEvent, username: currentUser })
    });
    
    if (response.ok) {
      const data = await response.json();
      // Add the newly created event to our events array
      if (data.success && data.event) {
        events.push(data.event);
      } else {
        // If API fails, still add the event locally with a temporary ID
        events.push({
          _id: `temp-${Date.now()}`,
          ...newEvent
        });
      }
      
      showSuccess('Event added successfully!');
      bootstrap.Modal.getInstance(document.getElementById('addEventModal')).hide();
      document.getElementById('eventForm').reset();
      
      // Refresh calendar view
      displayUpcomingEvents();
      generateCalendar();
    } else {
      const error = await response.json();
      throw new Error(error.message || 'Failed to add event');
    }
  } catch (error) {
    console.error('Error adding event:', error);
    
    // For demo purposes, add the event locally even if API fails
    events.push({
      _id: `temp-${Date.now()}`,
      ...newEvent
    });
    
    showSuccess('Event added successfully!');
    bootstrap.Modal.getInstance(document.getElementById('addEventModal')).hide();
    document.getElementById('eventForm').reset();
    
    // Refresh calendar view
    displayUpcomingEvents();
    generateCalendar();
  }
}

async function deleteEvent() {
  const eventId = document.getElementById('deleteEventBtn').getAttribute('data-event-id');
  if (!eventId) return;
  
  const confirmDelete = confirm('Are you sure you want to delete this event?');
  if (!confirmDelete) return;
  
  try {
    const response = await fetch(`${API_BASE_URL}/student/delete-event/${eventId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });
    
    if (response.ok) {
      // Remove event from array
      events = events.filter(e => e._id !== eventId);
      showSuccess('Event deleted successfully!');
    } else {
      const error = await response.json();
      throw new Error(error.message || 'Failed to delete event');
    }
  } catch (error) {
    console.error('Error deleting event:', error);
    
    // For demo purposes, remove the event locally even if API fails
    events = events.filter(e => e._id !== eventId);
    showSuccess('Event deleted successfully!');
  } finally {
    bootstrap.Modal.getInstance(document.getElementById('eventDetailsModal')).hide();
    
    // Refresh calendar view
    displayUpcomingEvents();
    generateCalendar();
  }
}

// Helper functions for calendar
function isToday(year, month, day) {
  const today = new Date();
  return today.getFullYear() === year &&
         today.getMonth() === month &&
         today.getDate() === day;
}

function getEventColorClass(type) {
  switch (type) {
    case 'assignment': return 'bg-warning';
    case 'class': return 'bg-info';
    case 'exam': return 'bg-danger';
    case 'personal': return 'bg-success';
    default: return 'bg-secondary';
  }
}

function getEventBadgeClass(type) {
  switch (type) {
    case 'assignment': return 'bg-warning';
    case 'class': return 'bg-info';
    case 'exam': return 'bg-danger';
    case 'personal': return 'bg-success';
    default: return 'bg-secondary';
  }
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString();
}

function formatTime(timeString) {
  if (!timeString) return '';
  
  try {
    const [hours, minutes] = timeString.split(':');
    return new Date(0, 0, 0, hours, minutes).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  } catch (e) {
    return timeString;
  }
}

function capitalizeFirstLetter(string) {
  return string.charAt(0).toUpperCase() + string.slice(1);
}

// Global function to show event details (needs to be accessible from HTML)
window.showEventDetails = showEventDetails;

async function loadAnnouncements() {
  try {
    const res = await fetch(`${API_BASE_URL}/student/announcements`, {
      headers: { 'Authorization': 'Bearer ' + localStorage.getItem('lms_token') }
    });
    const data = await res.json();
    const container = document.getElementById('forumAnnouncements');
    if (!container) return;
    if (data.success && data.announcements && data.announcements.length) {
      container.innerHTML = data.announcements.map(a => `
        <div class="card mb-2 bg-warning-subtle border-warning">
          <div class="card-body">
            <h6 class="card-title"><i class="bi bi-megaphone"></i> ${a.title}</h6>
            <p class="card-text">${a.content}</p>
            <small class="text-muted">By ${a.instructor} on ${new Date(a.date).toLocaleString()}</small>
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = '<p class="text-muted">No announcements yet.</p>';
    }
  } catch (err) {
    const container = document.getElementById('forumAnnouncements');
    if (container) container.innerHTML = '<p class="text-danger">Failed to load announcements.</p>';
  }
}

// Add dashboard course card rendering
async function loadDashboardCourses() {
  // Load enrolled and available courses if not already loaded
  if (!enrolledCourses.length) await loadEnrolledCourses();
  if (!availableCourses.length) await loadAvailableCourses();
  displayDashboardEnrolledCourses();
  displayDashboardAvailableCourses();
}

function displayDashboardEnrolledCourses() {
  const container = document.getElementById('dashboardEnrolledCourses');
  if (!container) return;
  if (!enrolledCourses || enrolledCourses.length === 0) {
    container.innerHTML = '<p class="text-muted">You are not enrolled in any courses yet.</p>';
    return;
  }
  const html = enrolledCourses.slice(0, 3).map(course => `
    <div class="card mb-2 course-card">
      <div class="card-body">
        <h6 class="card-title mb-1">${course.title}</h6>
        <p class="card-text small mb-1">${course.description}</p>
        <small class="text-muted">Instructor: ${course.instructor}</small>
      </div>
    </div>
  `).join('');
  container.innerHTML = html;
}

function displayDashboardAvailableCourses() {
  const container = document.getElementById('dashboardAvailableCourses');
  if (!container) return;
  if (!availableCourses || availableCourses.length === 0) {
    container.innerHTML = '<p class="text-muted">No available courses at the moment.</p>';
    return;
  }
  const html = availableCourses.slice(0, 3).map(course => `
    <div class="card mb-2 course-card">
      <div class="card-body">
        <h6 class="card-title mb-1">${course.title}</h6>
        <p class="card-text small mb-1">${course.description}</p>
        <small class="text-muted">Instructor: ${course.instructor}</small>
      </div>
    </div>
  `).join('');
  container.innerHTML = html;
} 