// Global variables
let currentUser = null;
let instructorCourses = [];
let instructorAssignments = [];
// Use API_BASE_URL from config file
const API_BASE_URL = CONFIG.API_BASE_URL;

// Initialize the dashboard
document.addEventListener('DOMContentLoaded', async () => {
  console.log('DOM Content Loaded - Instructor Panel');
  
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
  setupCourseSearch();
  setupAssignmentSearch();
  setupAssignmentFilter();
  setupStudentSearch();
  setupCourseFilter();
  setupProfileForm();
  setupCreateCourseForm();
  setupCreateAssignmentForm();
  setupReviewSubmissionForm();
  setupAnnouncementForm();
  setupScheduleClassForm();

  // Load initial data
  await loadDashboardData();
  await loadInstructorAnnouncements();
});

// Navigation handling
// Navigation handling
function setupNavigation() {
  const navLinks = document.querySelectorAll('.sidebar a[data-section]');
  console.log('Setting up navigation, found links:', navLinks.length);
  
  navLinks.forEach(link => {
    link.addEventListener('click', (e) => {
      e.preventDefault();
      console.log('Navigation clicked:', e.target);
      
      const section = e.target.closest('a').dataset.section;
      console.log('Switching to section:', section);
      
      if (section) {
        showSection(section);
        
        // Update active state
        navLinks.forEach(l => l.classList.remove('active'));
        e.target.closest('a').classList.add('active');
      }
    });
  });
}

function showSection(sectionId) {
  console.log('showSection called with:', sectionId);
  
  // Hide all sections
  document.querySelectorAll('.section').forEach(section => {
    section.style.display = 'none';
  });

  // Show selected section
  const section = document.getElementById(sectionId);
  console.log('Found section element:', section);
  
  if (section) {
    section.style.display = 'block';
    
    // Load section-specific data
    switch(sectionId) {
      case 'dashboard':
        loadDashboardData();
        break;
      case 'courses':
        loadCourses();
        break;
      case 'assignments':
        loadAssignments();
        break;
      case 'settings':
        // Settings don't need special loading
        break;
      default:
        console.log('Unknown section:', sectionId);
    }
  } else {
    console.error('Section not found:', sectionId);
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
    // Load instructor profile data
    const profileResponse = await fetch(`${API_BASE_URL}/instructor/profile?username=${currentUser}`, {
      headers: { 
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      }
    });
    
    // If profile endpoint fails, try using mock data
    let profileData;
    try {
      profileData = await profileResponse.json();
      if (!profileData.success) {
        throw new Error(profileData.message);
      }
    } catch (error) {
      console.warn('Using mock profile data due to API error:', error);
      profileData = getMockProfileData();
    }

    // Load instructor courses
    await loadCourses();
    
    // Update dashboard components with data
    updateDeadlines();
    updatePendingReviews();
    await updateNextClass();
    displayQuickCourses();
    await displayRecentActivity();

  } catch (error) {
    console.error('Error loading dashboard data:', error);
    showError('Error loading dashboard data. Using mock data instead.');
    
    // Use mock data when API fails
    instructorCourses = getMockCourses();
    instructorAssignments = getMockAssignments();
    
    // Update UI with mock data
    updateDeadlines();
    updatePendingReviews();
    await updateNextClass();
    displayQuickCourses();
    await displayRecentActivity();
  }
}

// Mock data functions for development and testing
function getMockProfileData() {
  return {
    success: true,
    profile: {
      username: currentUser,
      email: `${currentUser}@example.com`,
      courses: 3,
      students: 45,
      joinDate: '2024-01-15'
    }
  };
}

function getMockCourses() {
  return [
    {
      _id: 'course1',
      title: 'Web Development Fundamentals',
      description: 'Learn HTML, CSS, and JavaScript basics',
      enrolledStudents: 28,
      assignments: 12,
      startDate: '2025-01-10',
      category: 'programming'
    },
    {
      _id: 'course2',
      title: 'Advanced Python Programming',
      description: 'Dive deep into Python with advanced topics',
      enrolledStudents: 15,
      assignments: 8,
      startDate: '2025-02-05',
      category: 'programming'
    },
    {
      _id: 'course3',
      title: 'Data Science Essentials',
      description: 'Introduction to data science using Python',
      enrolledStudents: 22,
      assignments: 10,
      startDate: '2025-01-25',
      category: 'science'
    }
  ];
}

function getMockAssignments() {
  return [
    {
      _id: 'assign1',
      title: 'HTML Portfolio Project',
      course: 'Web Development Fundamentals',
      courseId: 'course1',
      dueDate: new Date(Date.now() + 86400000 * 5), // 5 days from now
      description: 'Create a personal portfolio website with HTML and CSS',
      points: 100,
      submissions: [
        { student: 'student1', submittedAt: new Date(Date.now() - 86400000), graded: false },
        { student: 'student2', submittedAt: new Date(Date.now() - 172800000), graded: true, grade: 85 }
      ]
    },
    {
      _id: 'assign2',
      title: 'JavaScript Calculator',
      course: 'Web Development Fundamentals',
      courseId: 'course1',
      dueDate: new Date(Date.now() + 86400000 * 10), // 10 days from now
      description: 'Build a functional calculator using JavaScript',
      points: 150,
      submissions: []
    },
    {
      _id: 'assign3',
      title: 'Python Data Analysis',
      course: 'Data Science Essentials',
      courseId: 'course3',
      dueDate: new Date(Date.now() + 86400000 * 2), // 2 days from now
      description: 'Analyze a dataset using pandas and create visualizations',
      points: 120,
      submissions: [
        { student: 'student3', submittedAt: new Date(Date.now() - 86400000), graded: false }
      ]
    }
  ];
}

// Dashboard components update functions
function updateDeadlines() {
  const container = document.getElementById('upcomingDeadlines');
  
  // Get upcoming deadlines from assignments
  const deadlines = instructorAssignments
    .filter(a => new Date(a.dueDate) > new Date())
    .sort((a, b) => new Date(a.dueDate) - new Date(b.dueDate))
    .slice(0, 3);
  
  if (deadlines.length === 0) {
    container.innerHTML = '<p class="text-muted">No upcoming deadlines</p>';
    return;
  }
  
  const html = deadlines.map(assignment => `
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

function updatePendingReviews() {
  const container = document.getElementById('pendingReviews');
  
  // Get pending submissions that need review
  const pendingSubmissions = instructorAssignments
    .flatMap(assignment => 
      assignment.submissions
        .filter(sub => !sub.graded)
        .map(sub => ({
          assignment: assignment.title,
          course: assignment.course,
          student: sub.student,
          submittedAt: sub.submittedAt,
          assignmentId: assignment._id
        }))
    )
    .sort((a, b) => new Date(a.submittedAt) - new Date(b.submittedAt));
  
  if (pendingSubmissions.length === 0) {
    container.innerHTML = '<p class="text-muted">No pending reviews</p>';
    return;
  }
  
  const totalPending = pendingSubmissions.length;
  const displayCount = Math.min(totalPending, 3);
  
  const html = pendingSubmissions.slice(0, displayCount).map(submission => `
    <div class="d-flex justify-content-between align-items-center mb-2">
      <div>
        <strong>${submission.student}</strong>: ${submission.assignment}
        <br>
        <small class="text-muted">${formatTimeAgo(submission.submittedAt)}</small>
      </div>
      <button class="btn btn-sm btn-outline-primary" onclick="openReviewModal('${submission.assignmentId}', '${submission.student}')">
        Review
      </button>
    </div>
  `).join('');
  
  container.innerHTML = html + (totalPending > displayCount 
    ? `<div class="text-center mt-2"><small class="text-muted">${totalPending - displayCount} more pending...</small></div>` 
    : '');
}

async function updateNextClass() {
  const container = document.getElementById('nextClass');
  try {
    const res = await fetch(`${API_BASE_URL}/instructor/next-class?username=${currentUser}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });
    const data = await res.json();
    if (data.success && data.nextClass) {
      const nextClass = data.nextClass;
      container.innerHTML = `
        <p>
          <strong>${nextClass.title}</strong><br>
          <small class="text-muted">${formatDate(nextClass.date)} at ${nextClass.time}</small>
        </p>
        <a href="${nextClass.link}" target="_blank" class="btn btn-sm btn-primary">
          Join ${nextClass.platform}
        </a>
      `;
    } else {
      throw new Error(data.message || 'No upcoming class');
    }
  } catch (err) {
    // Fallback to mock data
  const nextClass = {
    title: 'Web Development Fundamentals',
    date: new Date(Date.now() + 86400000), // Tomorrow
    time: '10:00 AM',
    platform: 'Zoom',
    link: 'https://zoom.us/j/123456789'
  };
  container.innerHTML = `
    <p>
      <strong>${nextClass.title}</strong><br>
      <small class="text-muted">${formatDate(nextClass.date)} at ${nextClass.time}</small>
    </p>
    <a href="${nextClass.link}" target="_blank" class="btn btn-sm btn-primary">
      Join ${nextClass.platform}
    </a>
      <div class="text-muted small mt-2">(Mock data shown due to API error)</div>
    `;
  }
}

function setupScheduleClassForm() {
  const modalEl = document.getElementById('scheduleClassModal');
  if (!modalEl) return;
  modalEl.addEventListener('show.bs.modal', () => {
    // populate course dropdown
    const select = document.getElementById('classCourse');
    if (!select) return;
    select.innerHTML = '<option value="">-- Select Course --</option>';
    (instructorCourses || []).forEach(c => {
      const opt = document.createElement('option');
      opt.value = c._id;
      opt.textContent = c.title;
      select.appendChild(opt);
    });
  });

  const saveBtn = document.getElementById('saveClassBtn');
  if (!saveBtn) return;
  saveBtn.addEventListener('click', async () => {
    const title = document.getElementById('classTitle').value.trim();
    const date = document.getElementById('classDate').value;
    const time = document.getElementById('classTime').value;
    const courseId = document.getElementById('classCourse').value;
    const platform = document.getElementById('classPlatform').value.trim();
    const link = document.getElementById('classLink').value.trim();
    const description = document.getElementById('classDescription').value.trim();

    if (!title || !date || !time || !courseId) {
      showError('Please fill in title, date, time and course.');
      return;
    }

    const startIso = new Date(`${date}T${time}:00`).toISOString();
    try {
      const res = await fetch(`${API_BASE_URL}/instructor/schedule-class`, {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title,
          start: startIso,
          description,
          platform,
          link,
          courseId,
          instructor: currentUser
        })
      });
      const data = await res.json();
      if (data.success) {
        showSuccess('Live class scheduled!');
        // refresh next class
        await updateNextClass();
        // close modal
        bootstrap.Modal.getInstance(modalEl).hide();
        // reset form
        document.getElementById('scheduleClassForm').reset();
      } else {
        showError(data.message || 'Failed to schedule class.');
      }
    } catch (err) {
      showError('Network error.');
    }
  });
}

async function displayRecentActivity() {
  const container = document.getElementById('recentActivity');
  try {
    const res = await fetch(`${API_BASE_URL}/instructor/recent-activity?username=${currentUser}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });
    const data = await res.json();
    if (data.success && Array.isArray(data.activities)) {
      const activities = data.activities;
      if (activities.length === 0) {
        container.innerHTML = '<p class="text-muted">No recent activity.</p>';
    return;
  }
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
    } else {
      throw new Error(data.message || 'No activity');
    }
  } catch (err) {
    // Fallback to mock data
  const activities = [
    {
      type: 'submission',
      description: 'John Doe submitted HTML Portfolio Project',
      timestamp: new Date(Date.now() - 3600000 * 2) // 2 hours ago
    },
    {
      type: 'enrollment',
      description: 'Mary Smith enrolled in Web Development Fundamentals',
      timestamp: new Date(Date.now() - 3600000 * 5) // 5 hours ago
    },
    {
      type: 'grade',
      description: 'You graded Jane Brown\'s Python Data Analysis assignment',
      timestamp: new Date(Date.now() - 86400000) // 1 day ago
    },
    {
      type: 'forum',
      description: 'New discussion topic: "Help with JavaScript functions"',
      timestamp: new Date(Date.now() - 86400000 * 2) // 2 days ago
    }
  ];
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
    container.innerHTML = html + '<div class="text-muted small mt-2">(Mock data shown due to API error)</div>';
  }
}

// Course management
async function loadCourses() {
  const coursesList = document.getElementById('coursesList');
  console.log('[Instructor Panel] loadCourses: Attempting to load courses...');
  if (!coursesList) {
    console.error('[Instructor Panel] loadCourses: coursesList element not found!');
    return;
  }
  
  // Show loading spinner
  coursesList.innerHTML = `
    <div class="text-center">
      <div class="spinner-border text-primary" role="status">
        <span class="visually-hidden">Loading...</span>
      </div>
    </div>
  `;
  
  const requestUrl = `${API_BASE_URL}/api/instructor/courses?username=${currentUser}`;
  console.log('[Instructor Panel] loadCourses: Fetching from URL:', requestUrl);

  try {
    const response = await fetch(requestUrl, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });

    console.log('[Instructor Panel] loadCourses: Received response object:', response);

    if (!response.ok) {
      console.error('[Instructor Panel] loadCourses: Network response was not ok. Status:', response.status);
      const errorText = await response.text();
      console.error('[Instructor Panel] loadCourses: Error response text:', errorText);
      coursesList.innerHTML = '<div class="alert alert-danger">Error: ' + response.status + ' - ' + response.statusText + '. ' + errorText + '</div>';
      return;
    }

    const data = await response.json();
    console.log('[Instructor Panel] loadCourses: Parsed JSON data:', data);

    if (data.success && data.courses) {
      console.log('[Instructor Panel] loadCourses: API call successful. Courses count:', data.courses.length);
      instructorCourses = data.courses;
      displayAllCourses(data.courses);
    } else {
      console.warn('[Instructor Panel] loadCourses: API call returned success:false or no courses array. Message:', data.message);
      coursesList.innerHTML = '<div class="alert alert-danger">Failed to load courses: ' + (data.message || 'Unknown error') + '</div>';
    }
  } catch (err) {
    console.error('[Instructor Panel] loadCourses: Error caught in catch block:', err);
    coursesList.innerHTML = '<div class="alert alert-danger">Critical error loading courses. Check console.</div>';
  }
}
function displayAllCourses(courses = instructorCourses) {
  const coursesList = document.getElementById('coursesList');
  if (!courses || courses.length === 0) {
    coursesList.innerHTML = '<div class="alert alert-info">No courses found.</div>';
    return;
  }
  
  const html = courses.map(course => `
    <div class="col-md-6 col-lg-4 mb-4">
      <div class="card h-100 shadow-sm">
        <div class="card-body">
          <h5 class="card-title">${course.title}</h5>
          <p class="card-text">${course.description}</p>
          <div class="mb-2">
            <span class="badge bg-info me-1">${course.category || 'General'}</span>
            <span class="badge bg-secondary">${course.enrolledStudents ? course.enrolledStudents.length : 0} Students</span>
          </div>
          ${course.startDate ? '<p class="small text-muted">Start Date: ' + new Date(course.startDate).toLocaleDateString() + '</p>' : ''}
          
          <button class="btn btn-outline-secondary btn-sm mt-2" type="button" data-bs-toggle="collapse" data-bs-target="#lectures-${course._id}" aria-expanded="false">
            <i class="bi bi-caret-down"></i> Lectures (${course.videos ? course.videos.length : 0})
          </button>
          <div class="collapse mt-2" id="lectures-${course._id}">
            <div class="card card-body">
              ${(course.videos && course.videos.length) ? 
                '<ul class="list-unstyled mb-0">' +
                course.videos.filter(v => v.startsWith('http')).map(v => '<li><a href="' + v + '" target="_blank"><i class="bi bi-link-45deg"></i> ' + v + '</a></li>').join('') +
                course.videos.filter(v => v.startsWith('/uploads/')).map(v => '<li><video src="' + v + '" controls width="100%" class="mb-2"></video></li>').join('') +
                '</ul>'
                : '<span class="text-muted">No lectures uploaded yet.</span>'}
            </div>
          </div>
        </div>
        <div class="card-footer bg-transparent">
          <div class="btn-group w-100" role="group">
            <button class="btn btn-primary btn-sm" onclick="editCourseModal('${course._id}', '${encodeURIComponent(course.title)}', '${encodeURIComponent(course.description)}', '${course.startDate || ''}', '${encodeURIComponent(course.category || '')}', '${encodeURIComponent((course.videos||[]).join('\\n'))}')">
              <i class="bi bi-pencil"></i> Edit
            </button>
            <button class="btn btn-danger btn-sm" onclick="deleteCourse('${course._id}')">
              <i class="bi bi-trash"></i> Delete
            </button>
          </div>
        </div>
      </div>
    </div>
  `).join('');
  
  coursesList.innerHTML = '<div class="row">' + html + '</div>';
}
function setupCourseSearch() {
  const searchInput = document.getElementById('courseSearch');
  searchInput.addEventListener('input', debounce(() => {
    filterCourses();
  }, 300));
}

function filterCourses() {
  const searchTerm = document.getElementById('courseSearch').value.toLowerCase();
  
  const filtered = instructorCourses.filter(course => 
    course.title.toLowerCase().includes(searchTerm) ||
    course.description.toLowerCase().includes(searchTerm)
  );
  
  displayAllCourses(filtered);
}

function displayAllCourses(courses = instructorCourses) {
  const coursesList = document.getElementById('coursesList');
  if (!courses || courses.length === 0) {
    coursesList.innerHTML = '<div class="alert alert-info">No courses found.</div>';
    return;
  }
  coursesList.innerHTML = courses.map((course, idx) => `
    <div class="card mb-3">
      <div class="card-body d-flex justify-content-between align-items-center">
        <div>
          <h5>${course.title}</h5>
          <p>${course.description}</p>
          <span class="badge bg-info">${course.category || ''}</span>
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
        <div>
          <button class="btn btn-primary btn-sm me-2" onclick="editCourseModal('${course._id}', '${encodeURIComponent(course.title)}', '${encodeURIComponent(course.description)}', '${course.startDate || ''}', '${encodeURIComponent(course.category || '')}', '${encodeURIComponent((course.videos||[]).join('\\n'))}')"><i class="bi bi-pencil"></i> Edit</button>
          <button class="btn btn-danger btn-sm" onclick="deleteCourse('${course._id}')"><i class="bi bi-trash"></i> Delete</button>
        </div>
      </div>
    </div>
  `).join('');
}

function setupCreateCourseForm() {
  const form = document.getElementById('createCourseForm');
  if (!form) return;
  document.getElementById('saveCourseBtn').onclick = async function() {
    const title = document.getElementById('courseTitle').value;
    const description = document.getElementById('courseDescription').value;
    const startDate = document.getElementById('courseStartDate').value;
    const category = document.getElementById('courseCategory').value;
    const videosRaw = document.getElementById('courseVideos').value;
    const videos = videosRaw.split('\n').map(v => v.trim()).filter(v => v);
    const videoFilesInput = document.getElementById('courseVideoFiles');
    if (!title || !description) {
      showError('Please fill in all required fields.');
      return;
    }
    try {
      const res = await fetch(`${API_BASE_URL}/api/instructor/courses`, {
        method: 'POST',
        headers: {
          'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          title,
          description,
          startDate,
          category,
          instructor: currentUser,
          videos
        })
      });
      const data = await res.json();
      if (data.success) {
        let uploadedVideos = [];
        if (videoFilesInput.files.length > 0) {
          const formData = new FormData();
          for (let i = 0; i < videoFilesInput.files.length; i++) {
            formData.append('videos', videoFilesInput.files[i]);
          }
          const uploadRes = await fetch(`${API_BASE_URL}/api/instructor/courses/${data.course._id}/upload-video`, {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
            },
            body: formData
          });
          const uploadData = await uploadRes.json();
          if (uploadData.success && uploadData.videos) {
            uploadedVideos = uploadData.videos;
          }
        }
        // Update local instructorCourses with new course and videos
        const newCourse = data.course;
        if (uploadedVideos.length) {
          newCourse.videos = (newCourse.videos || []).concat(uploadedVideos);
        }
        instructorCourses.push(newCourse);
        displayAllCourses();
        showSuccess('Course created successfully!');
        form.reset();
        // Close modal
        const modal = bootstrap.Modal.getInstance(document.getElementById('createCourseModal'));
        if (modal) modal.hide();
      } else {
        showError(data.message || 'Failed to create course.');
      }
    } catch (err) {
      showError('Network error.');
    }
  };
}

window.deleteCourse = async function(courseId) {
  if (!confirm('Are you sure you want to delete this course?')) return;
  try {
    const res = await fetch(`${API_BASE_URL}/instructor/courses/${courseId}`, {
      method: 'DELETE',
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });
    const data = await res.json();
    if (data.success) {
      showSuccess('Course deleted successfully!');
      loadCourses();
    } else {
      showError(data.message || 'Failed to delete course.');
    }
  } catch (err) {
    showError('Network error.');
  }
}

// Assignments functions (minimal implementation)
function setupAssignmentSearch() {
  // Placeholder setup function
  const searchInput = document.getElementById('assignmentSearch');
  if (searchInput) {
    searchInput.addEventListener('input', debounce(() => {
      filterAssignments();
    }, 300));
  }
}

function setupAssignmentFilter() {
  // Placeholder setup function
  const filterSelect = document.getElementById('assignmentFilter');
  if (filterSelect) {
    filterSelect.addEventListener('change', filterAssignments);
  }
}

function filterAssignments() {
  // Placeholder function
  console.log("Filtering assignments...");
}

function displayAssignments(assignments = instructorAssignments) {
  const container = document.getElementById('assignmentsList');
  if (!assignments || assignments.length === 0) {
    container.innerHTML = '<p class="text-muted">No assignments found.</p>';
    return;
  }
  const html = assignments.map(assignment => {
    // Use populated course title if available
    let courseTitle = assignment.course && assignment.course.title ? assignment.course.title : assignment.course;
    const courseObj = instructorCourses.find(c => c._id === (assignment.course && assignment.course._id ? assignment.course._id : assignment.course) || c.title === assignment.course);
    if (courseObj) courseTitle = courseObj.title;
    return `
    <div class="card shadow-sm mb-3 assignment-card">
      <div class="card-body">
        <div class="d-flex justify-content-between align-items-start">
          <div>
            <h5 class="card-title">${assignment.title}</h5>
            <p class="card-text"><strong>Course:</strong> ${courseTitle}</p>
            <div class="mb-2">
              <small class="text-muted">Due: ${formatDateTime(assignment.dueDate)}</small>
            </div>
            ${assignment.resourceFiles && assignment.resourceFiles.length ? `<div class='mb-2'><strong>Resources:</strong><ul>${assignment.resourceFiles.map(f => `<li><a href='${f}' target='_blank'>${f.split('/').pop()}</a></li>`).join('')}</ul></div>` : ''}
          </div>
          <div class="text-end">
            <!-- Add status/actions here if needed -->
          </div>
        </div>
      </div>
    </div>
    `;
  }).join('');
  container.innerHTML = html;
}

async function loadAssignments() {
  try {
    const response = await fetch(`${API_BASE_URL}/instructor/assignments?username=${currentUser}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });
    const data = await response.json();
    if (data.success) {
      instructorAssignments = data.assignments;
      displayAssignments(instructorAssignments);
    } else {
      document.getElementById('assignmentsList').innerHTML = `<div class='alert alert-danger'>${data.message || 'Failed to load assignments.'}</div>`;
    }
  } catch (err) {
    document.getElementById('assignmentsList').innerHTML = '<div class="alert alert-danger">Network error.</div>';
  }
}

function setupCreateAssignmentForm() {
  const saveBtn = document.getElementById('saveAssignmentBtn');
  const assignmentCourseSelect = document.getElementById('assignmentCourse');
  const assignmentLectureVideoSelect = document.getElementById('assignmentLectureVideo');
  const createAssignmentModal = document.getElementById('createAssignmentModal');

  if (createAssignmentModal) {
    createAssignmentModal.addEventListener('show.bs.modal', function() {
      // Always repopulate course dropdown
      if (assignmentCourseSelect) {
        assignmentCourseSelect.innerHTML = '<option value="">-- Select Course --</option>';
        instructorCourses.forEach(course => {
          assignmentCourseSelect.innerHTML += `<option value="${course._id}">${course.title}</option>`;
        });
      }
      // Also update lecture dropdown for selected course
      if (assignmentCourseSelect && assignmentLectureVideoSelect) {
        const courseId = assignmentCourseSelect.value;
        assignmentLectureVideoSelect.innerHTML = '<option value="">-- Select a lecture/video (optional) --</option>';
        if (!courseId) return;
        const course = instructorCourses.find(c => c._id === courseId);
        if (course && course.videos && course.videos.length) {
          course.videos.forEach((video, idx) => {
            let label = video.startsWith('http') ? video : `Lecture Video ${idx + 1}`;
            assignmentLectureVideoSelect.innerHTML += `<option value="${video}">${label}</option>`;
          });
        }
      }
    });
  }

  if (assignmentCourseSelect) {
    assignmentCourseSelect.addEventListener('change', function() {
      assignmentLectureVideoSelect.innerHTML = '<option value="">-- Select a lecture/video (optional) --</option>';
      const courseId = assignmentCourseSelect.value;
      if (!courseId) return;
      const course = instructorCourses.find(c => c._id === courseId);
      if (course && course.videos && course.videos.length) {
        course.videos.forEach((video, idx) => {
          let label = video.startsWith('http') ? video : `Lecture Video ${idx + 1}`;
          assignmentLectureVideoSelect.innerHTML += `<option value="${video}">${label}</option>`;
        });
      }
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener('click', async () => {
      const title = document.getElementById('assignmentTitle').value;
      const courseId = assignmentCourseSelect.value;
      const description = document.getElementById('assignmentDescription').value;
      const dueDate = document.getElementById('assignmentDueDate').value;
      const points = document.getElementById('assignmentPoints').value;
      const filesInput = document.getElementById('assignmentFiles');
      const lectureVideo = assignmentLectureVideoSelect.value;
      // Always get the current instructor username from localStorage
      const instructor = localStorage.getItem('lms_username');
      if (!title || !courseId || !description || !dueDate) {
        showError('Please fill in all required fields.');
        return;
      }
      try {
        // 1. Create assignment
        const res = await fetch(`${API_BASE_URL}/instructor/assignments`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ title, courseId, description, dueDate, points, instructor, lectureVideo })
        });
        const data = await res.json();
        if (data.success && data.assignment && filesInput.files.length > 0) {
          // 2. Upload files
          const formData = new FormData();
          for (let i = 0; i < filesInput.files.length; i++) {
            formData.append('files', filesInput.files[i]);
          }
          const uploadRes = await fetch(`${API_BASE_URL}/instructor/assignments/${data.assignment._id}/upload`, {
            method: 'POST',
            headers: {
              'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
            },
            body: formData
          });
          const uploadData = await uploadRes.json();
          if (!uploadData.success) {
            showError(uploadData.message || 'Assignment created, but file upload failed.');
          }
        }
        showSuccess('Assignment created successfully!');
        document.getElementById('createAssignmentForm').reset();
        loadAssignments();
        // Move focus out of the modal before hiding it (accessibility fix)
        document.body.focus();
      bootstrap.Modal.getInstance(document.getElementById('createAssignmentModal')).hide();
      } catch (err) {
        showError('Network error.');
      }
    });
  }
}

// Students functions (minimal implementation)
function setupStudentSearch() {
  // Placeholder setup function
}

function setupCourseFilter() {
  // Placeholder setup function
}

function loadStudents() {
  // Placeholder function
  console.log("Loading students data not implemented yet");
}

// Review submission form handling
function setupReviewSubmissionForm() {
  // Placeholder setup function
  const submitBtn = document.getElementById('submitReviewBtn');
  if (submitBtn) {
    submitBtn.addEventListener('click', () => {
      showSuccess("Submission has been graded (demo mode)");
      bootstrap.Modal.getInstance(document.getElementById('reviewAssignmentModal')).hide();
    });
  }
}

// Settings/profile functions
function setupProfileForm() {
  const form = document.getElementById('profileForm');
  if (form) {
    // Restore notification settings from localStorage
    const notificationSettings = [
      'emailNotifications',
      'assignmentReminders',
      'courseUpdates',
      'forumNotifications'
    ];
    notificationSettings.forEach(setting => {
      const checkbox = document.getElementById(setting);
      if (checkbox) {
        const saved = localStorage.getItem('instructor_' + setting);
        if (saved !== null) {
          checkbox.checked = saved === 'true';
        }
        checkbox.addEventListener('change', () => {
          localStorage.setItem('instructor_' + setting, checkbox.checked);
        });
      }
    });

    // Handle profile form submission
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const email = document.getElementById('profileEmail').value.trim();
      const currentPassword = document.getElementById('currentPassword').value;
      const newPassword = document.getElementById('newPassword').value;
      const confirmPassword = document.getElementById('confirmPassword').value;
      if (!email) {
        showError('Email is required.');
        return;
      }
      if (newPassword && newPassword !== confirmPassword) {
        showError('New passwords do not match.');
        return;
      }
      try {
        const res = await fetch(`${API_BASE_URL}/instructor/update-profile`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            username: currentUser,
            email,
            currentPassword,
            newPassword
          })
        });
        const data = await res.json();
        if (data.success) {
          showSuccess('Profile updated successfully!');
          // Optionally clear password fields
          document.getElementById('currentPassword').value = '';
          document.getElementById('newPassword').value = '';
          document.getElementById('confirmPassword').value = '';
        } else {
          showError(data.message || 'Failed to update profile.');
        }
      } catch (err) {
        showError('Network error.');
      }
    });
  }
}

// Utility functions
function showError(message) {
  // Basic alert - can be replaced with a prettier notification
  alert(message);
}

function showSuccess(message) {
  // Basic alert - can be replaced with a prettier notification
  alert(message);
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

function formatDate(dateString) {
  if (!dateString) return 'N/A';
  const date = new Date(dateString);
  return date.toLocaleDateString();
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
    case 'submission': return 'bi-file-earmark-text';
    case 'enrollment': return 'bi-person-plus';
    case 'grade': return 'bi-check-circle';
    case 'forum': return 'bi-chat-dots';
    default: return 'bi-bell';
  }
}

// Global functions for HTML access
window.viewCourse = function(courseId) {
  console.log("Viewing course:", courseId);
  // Placeholder function
}

window.editCourseModal = function(id, title, description, startDate, category, videos) {
  document.getElementById('editCourseId').value = id;
  document.getElementById('editCourseTitle').value = decodeURIComponent(title);
  document.getElementById('editCourseDescription').value = decodeURIComponent(description);
  document.getElementById('editCourseStartDate').value = startDate ? new Date(startDate).toISOString().split('T')[0] : '';
  document.getElementById('editCourseCategory').value = decodeURIComponent(category);
  document.getElementById('editCourseVideos').value = videos ? decodeURIComponent(videos) : '';
  document.getElementById('editCourseMessage').textContent = '';
  const modal = new bootstrap.Modal(document.getElementById('editCourseModal'));
  modal.show();
}

document.getElementById('editCourseForm').addEventListener('submit', async function(e) {
  e.preventDefault();
  const id = document.getElementById('editCourseId').value;
  const title = document.getElementById('editCourseTitle').value;
  const description = document.getElementById('editCourseDescription').value;
  const startDate = document.getElementById('editCourseStartDate').value;
  const category = document.getElementById('editCourseCategory').value;
  const videosRaw = document.getElementById('editCourseVideos').value;
  const videos = videosRaw.split('\n').map(v => v.trim()).filter(v => v);
  const videoFilesInput = document.getElementById('editCourseVideoFiles');
  const messageDiv = document.getElementById('editCourseMessage');
  messageDiv.textContent = '';
  try {
    const res = await fetch(`${API_BASE_URL}/instructor/courses/${id}`, {
      method: 'PUT',
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ title, description, startDate, category, instructor: currentUser, videos })
    });
    const data = await res.json();
    if (data.success) {
      let uploadedVideos = [];
      if (videoFilesInput.files.length > 0) {
        const formData = new FormData();
        for (let i = 0; i < videoFilesInput.files.length; i++) {
          formData.append('videos', videoFilesInput.files[i]);
        }
        const uploadRes = await fetch(`${API_BASE_URL}/instructor/courses/${id}/upload-video`, {
          method: 'POST',
          headers: {
            'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
          },
          body: formData
        });
        const uploadData = await uploadRes.json();
        if (uploadData.success && uploadData.videos) {
          uploadedVideos = uploadData.videos;
        }
      }
      // Update local instructorCourses with edited course and videos
      const idx = instructorCourses.findIndex(c => c._id === id);
      if (idx !== -1) {
        instructorCourses[idx] = data.course;
        if (uploadedVideos.length) {
          instructorCourses[idx].videos = (instructorCourses[idx].videos || []).concat(uploadedVideos);
        }
      }
      displayAllCourses();
      messageDiv.textContent = 'Course updated successfully!';
      messageDiv.className = 'alert alert-success';
      setTimeout(() => {
        bootstrap.Modal.getInstance(document.getElementById('editCourseModal')).hide();
      }, 800);
    } else {
      messageDiv.textContent = data.message || 'Failed to update course.';
      messageDiv.className = 'alert alert-danger';
    }
  } catch (err) {
    messageDiv.textContent = 'Network error.';
    messageDiv.className = 'alert alert-danger';
  }
});

window.openReviewModal = function(assignmentId, studentId) {
  console.log("Opening review for:", assignmentId, studentId);
  
  // Find the assignment
  const assignment = instructorAssignments.find(a => a._id === assignmentId);
  if (!assignment) return;
  
  // Find the submission
  const submission = assignment.submissions.find(s => s.student === studentId);
  if (!submission) return;
  
  // Populate modal
  document.getElementById('reviewAssignmentTitle').textContent = assignment.title;
  document.getElementById('reviewStudentName').textContent = studentId;
  document.getElementById('reviewSubmissionDate').textContent = formatDateTime(submission.submittedAt);
  document.getElementById('reviewContent').textContent = submission.content || "No content available. Demo mode.";
  document.getElementById('maxPoints').textContent = assignment.points;
  
  // Show the modal
  const modal = new bootstrap.Modal(document.getElementById('reviewAssignmentModal'));
  modal.show();
}

// Add after other section-specific loader functions (e.g., after loadAssignments)
/*
function loadCalendarEvents() {
  const calendarEl = document.getElementById('instructorCalendar');
  if (!calendarEl) return;

  // Ensure the calendar section is visible before rendering
  const calendarSection = document.getElementById('calendarSection');
  if (calendarSection && getComputedStyle(calendarSection).display === 'none') {
    // If not visible, delay rendering
    setTimeout(loadCalendarEvents, 100);
    return;
  }

  calendarEl.innerHTML = '';

  // Prepare events from assignments
  let events = (instructorAssignments || []).map(a => ({
    title: a.title,
    start: a.dueDate,
    description: a.description,
    backgroundColor: '#0d6efd'
  }));

  // Fallback: If no assignments, show a test event for debugging
  if (!events.length) {
    events = [
      { title: 'Test Event', start: new Date().toISOString(), backgroundColor: '#0d6efd', description: 'This is a test event. Add assignments to see them here.' }
    ];
  }

  // Initialize FullCalendar
  const calendar = new window.FullCalendar.Calendar(calendarEl, {
    initialView: 'dayGridMonth',
    height: 600,
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth,timeGridWeek,timeGridDay'
    },
    events,
    eventClick: function(info) {
      // Show a simple alert with assignment details
      alert(info.event.title + '\n' + (info.event.extendedProps.description || ''));
    }
  });
  calendar.render();
}
*/

function displayQuickCourses() {
  const container = document.getElementById('quickCourses');
  if (!instructorCourses || instructorCourses.length === 0) {
    container.innerHTML = '<p class="text-muted">No courses available.</p>';
    return;
  }
  // Show up to 3 courses
  const displayCourses = instructorCourses.slice(0, 3);
  const html = displayCourses.map(course => `
    <div class="col-md-4 mb-4">
      <div class="card shadow-sm h-100 course-card" onclick="viewCourse('${course._id}')">
        <div class="card-body">
          <h5 class="card-title">${course.title}</h5>
          <p class="card-text small">${course.description}</p>
          <div class="d-flex justify-content-between">
            <span class="badge bg-primary">${course.enrolledStudents} Students</span>
            <span class="badge bg-info">${course.assignments || 0} Assignments</span>
          </div>
        </div>
      </div>
    </div>
  `).join('');
  container.innerHTML = html;
  // Add a "View All" button if there are more courses
  if (instructorCourses.length > 3) {
    container.innerHTML += `
      <div class="col-12 text-center mt-2">
        <a href="#" class="btn btn-outline-primary btn-sm" data-section="courses" onclick="showSection('courses')">
          View All Courses (${instructorCourses.length})
        </a>
      </div>
    `;
  }
}

function setupAnnouncementForm() {
  const form = document.getElementById('announcementForm');
  if (!form) return;
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const title = document.getElementById('announcementTitle').value;
    const content = document.getElementById('announcementContent').value;
    const instructor = localStorage.getItem('lms_username');
    if (!title || !content) {
      showError('Please fill in all fields.');
      return;
    }
    const res = await fetch(`${API_BASE_URL}/instructor/announcements`, {
      method: 'POST',
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token'),
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ title, content, instructor })
    });
    const data = await res.json();
    if (data.success) {
      showSuccess('Announcement posted!');
      form.reset();
      await loadInstructorAnnouncements();
    } else {
      showError(data.message || 'Failed to post announcement.');
    }
  });
}

async function loadInstructorAnnouncements() {
  const container = document.getElementById('instructorForum');
  if (!container) return;
  try {
    const res = await fetch(`${API_BASE_URL}/instructor/announcements?instructor=${currentUser}`, {
      headers: {
        'Authorization': 'Bearer ' + localStorage.getItem('lms_token')
      }
    });
    const data = await res.json();
    if (data.success && data.announcements && data.announcements.length) {
      container.innerHTML = data.announcements.map(a => `
        <div class="card mb-2 bg-warning-subtle border-warning">
          <div class="card-body">
            <h6 class="card-title"><i class="bi bi-megaphone"></i> ${a.title}</h6>
            <p class="card-text">${a.content}</p>
            <small class="text-muted">${new Date(a.date).toLocaleString()}</small>
          </div>
        </div>
      `).join('');
    } else {
      container.innerHTML = '<p class="text-muted">No announcements yet.</p>';
    }
  } catch (err) {
    container.innerHTML = '<p class="text-danger">Failed to load announcements.</p>';
  }
} 
// Alternative navigation setup - add at the end of instructor.js
// Alternative navigation setup - add at the end of instructor.js
document.addEventListener('DOMContentLoaded', function() {
  // Wait a bit for everything to load
  setTimeout(() => {
    console.log('Setting up alternative navigation...');
    
    // Manual event listeners as backup
    const dashboardLink = document.querySelector('a[data-section="dashboard"]');
    const coursesLink = document.querySelector('a[data-section="courses"]');
    const assignmentsLink = document.querySelector('a[data-section="assignments"]');
    const settingsLink = document.querySelector('a[data-section="settings"]');
    
    // If data-section links don't exist, try by text content
    if (!dashboardLink || !coursesLink || !assignmentsLink || !settingsLink) {
      console.log('data-section links not found, trying by text...');
      
      // Find links by their text content
      const allSidebarLinks = document.querySelectorAll('.sidebar a');
      
      allSidebarLinks.forEach(link => {
        const text = link.textContent.trim();
        console.log('Found sidebar link:', text);
        
        if (text.includes('Dashboard')) {
          link.onclick = (e) => {
            e.preventDefault();
            console.log('Dashboard clicked');
            showSection('dashboard');
            document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
            link.classList.add('active');
          };
        } else if (text.includes('My Courses')) {
          link.onclick = (e) => {
            e.preventDefault();
            console.log('Courses clicked');
            showSection('courses');
            document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
            link.classList.add('active');
          };
        } else if (text.includes('Assignments')) {
          link.onclick = (e) => {
            e.preventDefault();
            console.log('Assignments clicked');
            showSection('assignments');
            document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
            link.classList.add('active');
          };
        } else if (text.includes('Settings')) {
          link.onclick = (e) => {
            e.preventDefault();
            console.log('Settings clicked');
            showSection('settings');
            document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
            link.classList.add('active');
          };
        }
      });
    } else {
      // Use data-section attributes if they exist
      if (dashboardLink) {
        dashboardLink.onclick = (e) => {
          e.preventDefault();
          showSection('dashboard');
          document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
          e.target.closest('a').classList.add('active');
        };
      }
      
      if (coursesLink) {
        coursesLink.onclick = (e) => {
          e.preventDefault();
          showSection('courses');
          document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
          e.target.closest('a').classList.add('active');
        };
      }
      
      if (assignmentsLink) {
        assignmentsLink.onclick = (e) => {
          e.preventDefault();
          showSection('assignments');
          document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
          e.target.closest('a').classList.add('active');
        };
      }
      
      if (settingsLink) {
        settingsLink.onclick = (e) => {
          e.preventDefault();
          showSection('settings');
          document.querySelectorAll('.sidebar a').forEach(a => a.classList.remove('active'));
          e.target.closest('a').classList.add('active');
        };
      }
    }
  }, 1000);
});




// Fix navigation - add at the very end of instructor.js
setTimeout(() => {
  console.log('Setting up navigation fix...');
  
  // Find all sidebar links
  const sidebarLinks = document.querySelectorAll('.sidebar a');
  console.log('Found sidebar links:', sidebarLinks.length);
  
  sidebarLinks.forEach(link => {
    const text = link.textContent.trim();
    console.log('Processing link:', text);
    
    // Skip logout and contact links
    if (text.includes('Logout') || text.includes('Contact')) {
      return;
    }
    
    link.addEventListener('click', function(e) {
      e.preventDefault();
      console.log('Link clicked:', text);
      
      // Remove active class from all links
      sidebarLinks.forEach(l => l.classList.remove('active'));
      // Add active class to clicked link
      this.classList.add('active');
      
      // Show appropriate section
      if (text.includes('Dashboard')) {
        showSection('dashboard');
      } else if (text.includes('My Courses')) {
        showSection('courses');
      } else if (text.includes('Assignments')) {
        showSection('assignments');
      } else if (text.includes('Settings')) {
        showSection('settings');
      }
    });
  });
}, 2000);