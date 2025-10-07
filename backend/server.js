require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });
const express = require('express');
const cors = require('cors');
const path = require('path');
const bodyParser = require('body-parser');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const multer = require('multer');
const upload = multer({ dest: path.join(__dirname, '../uploads/') });
const jwt = require('jsonwebtoken');
const JWT_SECRET = process.env.JWT_SECRET || 'dev_insecure_change_me';

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Middleware
const allowedOrigin = process.env.CORS_ORIGIN || 'http://localhost:3000';
app.use(cors({
  origin: allowedOrigin,
  credentials: true
}));
app.use(bodyParser.json());
app.use(express.static(path.join(__dirname, '..')));
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), {
  setHeaders: (res) => {
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  }
}));

// Authentication middleware
const authenticateUser = (req, res, next) => {
    const token = req.headers.authorization;
    if (!token) {
        return res.status(401).json({ error: 'Authentication required' });
    }
    // Add proper JWT verification here
    next();
};

// JWT authentication middleware
function authenticateJWT(req, res, next) {
  const authHeader = req.headers.authorization;
  if (authHeader) {
    const token = authHeader.split(' ')[1];
    jwt.verify(token, JWT_SECRET, (err, user) => {
      if (err) {
        return res.status(403).json({ error: 'Invalid token' });
      }
      req.user = user;
      next();
    });
  } else {
    res.status(401).json({ error: 'Authentication required' });
  }
}

// Routes
// app.post('/api/login', (req, res) => {
//     const { username, password, role } = req.body;
//     // Add proper authentication logic here
//     res.json({ 
//         success: true, 
//         token: 'dummy-token',
//         role: role,
//         username: username
//     });
// });

// app.post('/api/register', (req, res) => {
//     const { username, email, password, role } = req.body;
//     // Add validation and user creation logic
//     users.push({ username, email, role });
//     res.json({ success: true });
// });

// app.get('/courses', (req, res) => {
//     res.json(courses);
// });

// app.get('/announcements', authenticateUser, (req, res) => {
//     res.json(announcements);
// });

// app.post('/announcements', authenticateUser, (req, res) => {
//     const { title, content, author } = req.body;
//     announcements.push({ title, content, author, date: new Date() });
//     res.json({ success: true });
// });

// Error handling
app.use((err, req, res, next) => {
    console.error(err.stack);
    res.status(500).json({ error: 'Something went wrong!' });
});

// Start server
app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
});

// MongoDB connection
const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/lms';
mongoose.connect(MONGO_URI, {
  useNewUrlParser: true,
  useUnifiedTopology: true
}).then(() => console.log('MongoDB connected'))
  .catch(err => console.error('MongoDB connection error:', err));

// User schema
const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  email: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: { type: String, enum: ['student', 'instructor', 'admin'], required: true }
});
const User = mongoose.model('User', userSchema);

// Assignment schema: use course as ObjectId reference
const assignmentSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  dueDate: { type: Date, required: true },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', required: true },
  resourceFiles: [{ type: String }],
  lectureVideo: { type: String },
  points: { type: Number, required: true },
  instructor: { type: String, required: true },
  submissions: [{
    student: String,
    submittedAt: Date,
    content: String,
    files: [String],
    graded: Boolean,
    grade: Number,
    feedback: String
  }]
});
const Assignment = mongoose.model('Assignment', assignmentSchema);

// Course schema
const courseSchema = new mongoose.Schema({
  title: { type: String, required: true },
  description: { type: String, required: true },
  instructor: { type: String, required: true },
  videos: [{ type: String }], // Array of video URLs
  startDate: { type: Date },
  category: { type: String },
  enrolledStudents: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }]
});
const Course = mongoose.model('Course', courseSchema);

// Event schema (supports live classes)
const eventSchema = new mongoose.Schema({
  title: { type: String, required: true },
  start: { type: Date, required: true },
  end: { type: Date },
  description: { type: String },
  type: { type: String, enum: ['class', 'exam', 'assignment', 'personal'], default: 'class' },
  platform: { type: String },
  link: { type: String },
  instructor: { type: String },
  course: { type: mongoose.Schema.Types.ObjectId, ref: 'Course' }
});
const Event = mongoose.model('Event', eventSchema);

// Message schema
const messageSchema = new mongoose.Schema({
  name: { type: String, required: true },
  email: { type: String, required: true },
  role: { type: String, enum: ['student', 'instructor'], required: true },
  message: { type: String, required: true },
  date: { type: Date, default: Date.now }
});
const Message = mongoose.model('Message', messageSchema);

// Announcement schema
const announcementSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  instructor: { type: String, required: true },
  date: { type: Date, default: Date.now }
});
const Announcement = mongoose.model('Announcement', announcementSchema);

// Forum Topic schema
const forumTopicSchema = new mongoose.Schema({
  title: { type: String, required: true },
  content: { type: String, required: true },
  category: { type: String, required: true },
  author: { type: String, required: true }, // username
  date: { type: Date, default: Date.now },
  replies: [{
    author: String,
    content: String,
    date: { type: Date, default: Date.now }
  }]
});
const ForumTopic = mongoose.model('ForumTopic', forumTopicSchema);

// Register endpoint
app.post('/api/register', async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !email || !password || !role) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    // Prevent new admin registrations if an admin already exists
    if (role === 'admin') {
      const adminExists = await User.exists({ role: 'admin' });
      if (adminExists) {
        return res.json({ success: false, message: 'Admin registration is not allowed.' });
      }
    }
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });
    if (existingUser) {
      return res.json({ success: false, message: 'Username or email already exists.' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, email, password: hashedPassword, role });
    await user.save();
    res.json({ success: true });
  } catch (err) {
    console.error('Register error:', err);
    res.json({ success: false, message: 'Registration failed.' });
  }
});

// Login endpoint
app.post('/api/login', async (req, res) => {
  const { username, password, role } = req.body;
  if (!username || !password || !role) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const user = await User.findOne({ username, role });
    if (!user) {
      return res.json({ success: false, message: 'Invalid credentials.' });
    }
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.json({ success: false, message: 'Invalid credentials.' });
    }
    // Issue JWT
    const token = jwt.sign({ username: user.username, role: user.role, id: user._id }, JWT_SECRET, { expiresIn: '2h' });
    res.json({ success: true, username: user.username, role: user.role, token });
  } catch (err) {
    console.error('Login error:', err);
    res.json({ success: false, message: 'Login failed.' });
  }
});

// Admin: Get all users
app.get('/api/admin/users', authenticateJWT, async (req, res) => {
  // In production, check for admin authentication here
  try {
    const users = await User.find({}, '-password'); // Exclude password
    res.json({ success: true, users });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch users.' });
  }
});

// Admin: Add a user
app.post('/api/admin/users', async (req, res) => {
  const { username, email, password, role } = req.body;
  if (!username || !email || !password || !role) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });
    if (existingUser) {
      return res.json({ success: false, message: 'Username or email already exists.' });
    }
    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, email, password: hashedPassword, role });
    await user.save();
    res.json({ success: true, user: { username, email, role } });
  } catch (err) {
    res.json({ success: false, message: 'Failed to add user.' });
  }
});

// Admin: Delete a user
app.delete('/api/admin/users/:username', async (req, res) => {
  const { username } = req.params;
  try {
    const result = await User.deleteOne({ username });
    if (result.deletedCount === 0) {
      return res.json({ success: false, message: 'User not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false, message: 'Failed to delete user.' });
  }
});

// Admin: Get all assignments
app.get('/api/admin/assignments', async (req, res) => {
  try {
    const assignments = await Assignment.find();
    res.json({ success: true, assignments });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch assignments.' });
  }
});

// Admin: Add an assignment
app.post('/api/admin/assignments', async (req, res) => {
  const { title, description, dueDate, course } = req.body;
  if (!title || !description || !dueDate || !course) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const assignment = new Assignment({ title, description, dueDate, course });
    await assignment.save();
    res.json({ success: true, assignment });
  } catch (err) {
    res.json({ success: false, message: 'Failed to add assignment.' });
  }
});

// Admin: Get all courses
app.get('/api/admin/courses', async (req, res) => {
  try {
    const courses = await Course.find();
    res.json({ success: true, courses });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch courses.' });
  }
});

// Admin: Add a course
app.post('/api/admin/courses', async (req, res) => {
  const { title, description, instructor } = req.body;
  if (!title || !description || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const course = new Course({ title, description, instructor });
    await course.save();
    res.json({ success: true, course });
  } catch (err) {
    res.json({ success: false, message: 'Failed to add course.' });
  }
});

// Admin: Delete a course
app.delete('/api/admin/courses/:id', async (req, res) => {
  const { id } = req.params;
  try {
    const result = await Course.deleteOne({ _id: id });
    if (result.deletedCount === 0) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false, message: 'Failed to delete course.' });
  }
});

// Admin: Edit a course
app.put('/api/admin/courses/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, instructor } = req.body;
  if (!title || !description || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const updated = await Course.findByIdAndUpdate(id, { title, description, instructor }, { new: true });
    if (!updated) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    res.json({ success: true, course: updated });
  } catch (err) {
    res.json({ success: false, message: 'Failed to update course.' });
  }
});

// Admin: Get all messages
app.get('/api/admin/messages', async (req, res) => {
  try {
    const messages = await Message.find().sort({ date: -1 });
    res.json({ success: true, messages });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch messages.' });
  }
});

// Create default admin if not exists
(async () => {
  try {
    const adminExists = await User.exists({ role: 'admin' });
    if (!adminExists) {
      const hashedPassword = await bcrypt.hash('admin99', 10);
      await User.create({
        username: 'admin123',
        email: 'admin@example.com',
        password: hashedPassword,
        role: 'admin'
      });
      console.log('Default admin user created: admin123 / admin99');
    }
  } catch (err) {
    console.error('Error creating default admin:', err);
  }
})();

// Instructor: Edit a course
app.put('/api/instructor/courses/:id', async (req, res) => {
  const { id } = req.params;
  const { title, description, startDate, category, instructor } = req.body;
  if (!title || !description || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    // Only allow update if the instructor matches
    const course = await Course.findById(id);
    if (!course) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    if (course.instructor !== instructor) {
      return res.json({ success: false, message: 'Unauthorized.' });
    }
    course.title = title;
    course.description = description;
    if (startDate) course.startDate = startDate;
    if (category) course.category = category;
    await course.save();
    res.json({ success: true, course });
  } catch (err) {
    res.json({ success: false, message: 'Failed to update course.' });
  }
});

// Instructor: Create a course
app.post('/api/instructor/courses', async (req, res) => {
  const { title, description, startDate, category, instructor } = req.body;
  if (!title || !description || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const course = new Course({ title, description, instructor });
    if (startDate) course.startDate = startDate;
    if (category) course.category = category;
    await course.save();
    res.json({ success: true, course });
  } catch (err) {
    res.json({ success: false, message: 'Failed to create course.' });
  }
});

// Instructor: Get all courses for the current instructor
app.get('/api/instructor/courses', async (req, res) => {
  console.log('--- GET /api/instructor/courses ---'); // Log route entry
  const { username } = req.query;
  console.log('Query username:', username); // Log received username
  if (!username) {
    console.log('Username is missing, sending error.');
    return res.json({ success: false, message: 'Username is required.' });
  }
  try {
    console.log(`Fetching courses for instructor: ${username}`);
    const courses = await Course.find({ instructor: username });
    console.log('Courses found:', courses.length);
    res.json({ success: true, courses });
  } catch (err) {
    console.error('Error fetching instructor courses:', err); // Log any error
    res.json({ success: false, message: 'Failed to fetch courses.' });
  }
});

// Instructor: Upload resource files for an assignment
app.post('/api/instructor/assignments/:id/upload', upload.array('files', 5), async (req, res) => {
  const { id } = req.params;
  try {
    const assignment = await Assignment.findById(id);
    if (!assignment) {
      return res.json({ success: false, message: 'Assignment not found.' });
    }
    const fileUrls = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
    assignment.resourceFiles = (assignment.resourceFiles || []).concat(fileUrls);
    await assignment.save();
    res.json({ success: true, files: fileUrls });
  } catch (err) {
    console.error('File upload error:', err);
    res.json({ success: false, message: 'Failed to upload files.' });
  }
});

// Instructor: Upload video files for a course
app.post('/api/instructor/courses/:id/upload-video', upload.array('videos', 5), async (req, res) => {
  const { id } = req.params;
  try {
    const course = await Course.findById(id);
    if (!course) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    
    if (!req.files || req.files.length === 0) {
      return res.json({ success: false, message: 'No files were uploaded.' });
    }
    
    const videoUrls = req.files.map(f => `/uploads/${f.filename}`);
    course.videos = (course.videos || []).concat(videoUrls);
    await course.save();
    res.json({ success: true, videos: videoUrls });
  } catch (err) {
    console.error('Video upload error:', err);
    res.json({ success: false, message: 'Failed to upload videos.' });
  }
});

// Instructor: Create an assignment (now expects courseId)
app.post('/api/instructor/assignments', async (req, res) => {
  const { title, courseId, description, dueDate, points, instructor, lectureVideo } = req.body;
  if (!title || !courseId || !description || !dueDate || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const assignment = new Assignment({ title, course: courseId, description, dueDate, points, instructor, lectureVideo });
    await assignment.save();
    res.json({ success: true, assignment });
  } catch (err) {
    res.json({ success: false, message: 'Failed to create assignment.' });
  }
});

// Instructor: Get profile
app.get('/api/instructor/profile', async (req, res) => {
  const { username } = req.query;
  if (!username) {
    return res.json({ success: false, message: 'Username is required.' });
  }
  try {
    const user = await User.findOne({ username, role: 'instructor' }, '-password');
    if (!user) {
      return res.json({ success: false, message: 'Instructor not found.' });
    }
    // Count courses and students
    const courses = await Course.find({ instructor: username });
    // For demo, students count is sum of enrolledStudents field if present, else 0
    let students = 0;
    if (courses.length > 0 && courses[0].enrolledStudents !== undefined) {
      students = courses.reduce((sum, c) => sum + (c.enrolledStudents || 0), 0);
    }
    res.json({
      success: true,
      profile: {
        username: user.username,
        email: user.email,
        role: user.role,
        courses: courses.length,
        students,
        joinDate: user.createdAt || user._id.getTimestamp()
      }
    });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch profile.' });
  }
});

// Instructor: Get all assignments for the current instructor
app.get('/api/instructor/assignments', async (req, res) => {
  const { username } = req.query;
  if (!username) {
    return res.json({ success: false, message: 'Username is required.' });
  }
  try {
    const assignments = await Assignment.find({ instructor: username });
    res.json({ success: true, assignments });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch assignments.' });
  }
});

// Get student profile
app.get('/api/student/profile', async (req, res) => {
  const { username } = req.query;
  if (!username) return res.json({ success: false, message: 'Username required.' });
  const user = await User.findOne({ username, role: 'student' }, '-password');
  if (!user) return res.json({ success: false, message: 'Student not found.' });
  res.json({ success: true, profile: user });
});

// Get enrolled courses for a student
app.get('/api/student/enrolled-courses', async (req, res) => {
  const { username } = req.query;
  const user = await User.findOne({ username, role: 'student' });
  if (!user) return res.json({ success: false, message: 'Student not found.' });
  const courses = await Course.find({ enrolledStudents: user._id });
  res.json({ success: true, courses });
});

// Get available courses for a student (not yet enrolled)
app.get('/api/student/available-courses', async (req, res) => {
  const { username } = req.query;
  const user = await User.findOne({ username, role: 'student' });
  if (!user) return res.json({ success: false, message: 'Student not found.' });
  const courses = await Course.find({ enrolledStudents: { $ne: user._id } });
  res.json({ success: true, courses });
});

// Enroll a student in a course
app.post('/api/student/enroll', async (req, res) => {
  const { username, courseId } = req.body;
  const user = await User.findOne({ username, role: 'student' });
  if (!user) return res.json({ success: false, message: 'Student not found.' });
  const course = await Course.findById(courseId);
  if (!course) return res.json({ success: false, message: 'Course not found.' });
  if (course.enrolledStudents.includes(user._id)) {
    return res.json({ success: false, message: 'Already enrolled.' });
  }
  course.enrolledStudents.push(user._id);
  await course.save();
  res.json({ success: true });
});

// Get assignments for a student (in enrolled courses, by courseId)
app.get('/api/student/assignments', async (req, res) => {
  const { username } = req.query;
  const user = await User.findOne({ username, role: 'student' });
  if (!user) return res.json({ success: false, message: 'Student not found.' });
  const courses = await Course.find({ enrolledStudents: user._id });
  const courseIds = courses.map(c => c._id);
  // Find assignments linked to any of the student's enrolled courses
  const assignments = await Assignment.find({ course: { $in: courseIds } }).populate('course');
  res.json({ success: true, assignments });
});

// Student: Submit assignment (with file upload)
app.post('/api/student/submit-assignment/:assignmentId', upload.array('files', 5), async (req, res) => {
  const { assignmentId } = req.params;
  const username = req.body.username || req.headers['x-username'] || req.user?.username; // adjust as needed
  const content = req.body.content;
  try {
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) return res.json({ success: false, message: 'Assignment not found.' });

    // You may want to store submissions in a separate collection, but for now, let's add a submissions array to Assignment
    if (!assignment.submissions) assignment.submissions = [];
    const fileUrls = req.files.map(f => `/uploads/${f.filename}`);
    assignment.submissions.push({
      student: username,
      submittedAt: new Date(),
      content,
      files: fileUrls,
      graded: false
    });
    await assignment.save();
    res.json({ success: true });
  } catch (err) {
    console.error('Assignment submission error:', err);
    res.json({ success: false, message: 'Failed to submit assignment.' });
  }
});

// Instructor: Post an announcement
app.post('/api/instructor/announcements', async (req, res) => {
  const { title, content, instructor } = req.body;
  if (!title || !content || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const announcement = new Announcement({ title, content, instructor });
    await announcement.save();
    res.json({ success: true, announcement });
  } catch (err) {
    res.json({ success: false, message: 'Failed to post announcement.' });
  }
});

// Student: Get all announcements
app.get('/api/student/announcements', async (req, res) => {
  try {
    const announcements = await Announcement.find().sort({ date: -1 });
    res.json({ success: true, announcements });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch announcements.' });
  }
});

// Create a new topic
app.post('/api/student/create-topic', async (req, res) => {
  const { title, content, category } = req.body;
  const author = req.body.author || req.body.username;
  if (!title || !content || !category || !author) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const topic = new ForumTopic({ title, content, category, author });
    await topic.save();
    res.json({ success: true, topic });
  } catch (err) {
    res.json({ success: false, message: 'Failed to create topic.' });
  }
});

// Get all topics (optionally filter by category)
app.get('/api/student/forum-topics', async (req, res) => {
  const { category } = req.query;
  try {
    const query = category ? { category } : {};
    const topics = await ForumTopic.find(query).sort({ date: -1 });
    res.json({ success: true, topics });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch topics.' });
  }
});

// Get a single topic (with replies)
app.get('/api/student/forum-topics/:id', async (req, res) => {
  try {
    const topic = await ForumTopic.findById(req.params.id);
    if (!topic) return res.json({ success: false, message: 'Topic not found.' });
    res.json({ success: true, topic });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch topic.' });
  }
});

// Post a reply to a topic
app.post('/api/student/forum-topics/:id/reply', async (req, res) => {
  const { content, author } = req.body;
  if (!content || !author) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const topic = await ForumTopic.findById(req.params.id);
    if (!topic) return res.json({ success: false, message: 'Topic not found.' });
    topic.replies.push({ content, author });
    await topic.save();
    res.json({ success: true, topic });
  } catch (err) {
    res.json({ success: false, message: 'Failed to post reply.' });
  }
});

// Instructor: Get all announcements for this instructor (or all if no instructor param)
app.get('/api/instructor/announcements', async (req, res) => {
  const { instructor } = req.query;
  try {
    let query = {};
    if (instructor) query.instructor = instructor;
    const announcements = await Announcement.find(query).sort({ date: -1 });
    res.json({ success: true, announcements });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch announcements.' });
  }
});

// Instructor: Schedule a live class event
app.post('/instructor/schedule-class', authenticateJWT, async (req, res) => {
  try {
    const { title, start, end, description, platform, link, courseId, instructor } = req.body;
    if (!title || !start || !courseId || !instructor) {
      return res.json({ success: false, message: 'Title, start, courseId, instructor are required.' });
    }
    const course = await Course.findById(courseId);
    if (!course) return res.json({ success: false, message: 'Course not found.' });
    if (course.instructor !== instructor) return res.json({ success: false, message: 'Unauthorized.' });
    const ev = new Event({
      title,
      start: new Date(start),
      end: end ? new Date(end) : undefined,
      description,
      platform,
      link,
      type: 'class',
      instructor,
      course: course._id
    });
    await ev.save();
    res.json({ success: true, event: ev });
  } catch (err) {
    console.error('Schedule class error:', err);
    res.json({ success: false, message: 'Failed to schedule class.' });
  }
});

app.post('/api/courses', async (req, res) => {
  const { title, description, instructor } = req.body;
  if (!title || !description || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const course = new Course({ title, description, instructor });
    await course.save();
    res.json({ success: true, course });
  } catch (err) {
    res.json({ success: false, message: 'Failed to add course.' });
  }
});

app.get('/api/courses', async (req, res) => {
  try {
    const courses = await Course.find();
    res.json({ success: true, courses });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed to fetch courses.' });
  }
}); 
// Student endpoints without /api prefix (to match frontend calls)
app.get('/student/profile', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  if (!username) return res.json({ success: false, message: 'Username required.' });
  try {
    const user = await User.findOne({ username, role: 'student' }, '-password');
    if (!user) return res.json({ success: false, message: 'Student not found.' });
    res.json({ success: true, profile: user });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch profile.' });
  }
});

app.get('/student/progress', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    // Mock progress data for now
    const progressData = {
      overallProgress: 75,
      progress: [
        { course: 'Web Development', completionPercentage: 80, lastAccessed: new Date() },
        { course: 'JavaScript Basics', completionPercentage: 65, lastAccessed: new Date() }
      ]
    };
    res.json({ success: true, ...progressData });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch progress.' });
  }
});

app.get('/student/enrolled-courses', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    const user = await User.findOne({ username, role: 'student' });
    if (!user) return res.json({ success: false, message: 'Student not found.' });
    const courses = await Course.find({ enrolledStudents: user._id });
    res.json({ success: true, courses });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch enrolled courses.' });
  }
});

app.get('/student/available-courses', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    const user = await User.findOne({ username, role: 'student' });
    if (!user) return res.json({ success: false, message: 'Student not found.' });
    const courses = await Course.find({ enrolledStudents: { $ne: user._id } });
    res.json({ success: true, courses });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch available courses.' });
  }
});

app.post('/student/enroll', authenticateJWT, async (req, res) => {
  const { username, courseId } = req.body;
  try {
    const user = await User.findOne({ username, role: 'student' });
    if (!user) return res.json({ success: false, message: 'Student not found.' });
    const course = await Course.findById(courseId);
    if (!course) return res.json({ success: false, message: 'Course not found.' });
    if (course.enrolledStudents.includes(user._id)) {
      return res.json({ success: false, message: 'Already enrolled.' });
    }
    course.enrolledStudents.push(user._id);
    await course.save();
    res.json({ success: true });
  } catch (err) {
    res.json({ success: false, message: 'Enrollment failed.' });
  }
});

app.get('/student/assignments', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    const user = await User.findOne({ username, role: 'student' });
    if (!user) return res.json({ success: false, message: 'Student not found.' });
    const courses = await Course.find({ enrolledStudents: user._id });
    const courseIds = courses.map(c => c._id);
    const assignments = await Assignment.find({ course: { $in: courseIds } }).populate('course');
    
    // Add submission status for each assignment
    const assignmentsWithStatus = assignments.map(assignment => {
      const submission = assignment.submissions.find(sub => sub.student === username);
      return {
        ...assignment.toObject(),
        submitted: !!submission,
        graded: submission ? submission.graded : false,
        grade: submission ? submission.grade : null,
        course: assignment.course ? assignment.course.title : 'Unknown Course'
      };
    });

    res.json({ success: true, assignments: assignmentsWithStatus });
  } catch (err) {
    console.error('Error loading student assignments:', err);
    res.json({ success: false, message: 'Failed to load assignments.' });
  }
});

app.post('/student/submit-assignment/:id', authenticateJWT, upload.array('files'), async (req, res) => {
  try {
    const { id } = req.params;
    const { content } = req.body;
    const files = req.files ? req.files.map(file => `/uploads/${file.filename}`) : [];
    const student = req.user.username;

    const assignment = await Assignment.findById(id);
    if (!assignment) {
      return res.json({ success: false, message: 'Assignment not found' });
    }

    // Check if already submitted
    const existingSubmission = assignment.submissions.find(sub => sub.student === student);
    if (existingSubmission) {
      return res.json({ success: false, message: 'Assignment already submitted' });
    }

    assignment.submissions.push({ student, content, files });
    await assignment.save();

    res.json({ success: true, message: 'Assignment submitted successfully' });
  } catch (error) {
    console.error('Submission error:', error);
    res.json({ success: false, message: 'Submission failed' });
  }
});

// Student: Events include upcoming live classes across enrolled courses
app.get('/student/events', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    const user = await User.findOne({ username, role: 'student' });
    if (!user) return res.json({ success: false, message: 'Student not found.' });

    const courses = await Course.find({ enrolledStudents: user._id }, { _id: 1 });
    const courseIds = courses.map(c => c._id);

    const now = new Date();
    const classEvents = await Event.find({
      type: 'class',
      course: { $in: courseIds },
      start: { $gte: new Date(now.getTime() - 1000 * 60 * 60 * 24) } // last 24h to future
    }).sort({ start: 1 });

    const events = classEvents.map(ev => ({
      _id: ev._id,
      title: ev.title,
      date: ev.start,
      time: ev.start ? new Date(ev.start).toTimeString().slice(0,5) : undefined,
      type: 'class',
      description: ev.description,
      platform: ev.platform,
      link: ev.link,
      course: ev.course
    }));

    res.json({ success: true, events });
  } catch (err) {
    console.error('Failed to fetch student events:', err);
    res.json({ success: false, message: 'Failed to fetch events.' });
  }
});

app.post('/student/add-event', authenticateJWT, async (req, res) => {
  try {
    const event = new Event(req.body);
    await event.save();
    res.json({ success: true, event });
  } catch (err) {
    res.json({ success: false, message: 'Failed to add event.' });
  }
});

app.delete('/student/delete-event/:id', authenticateJWT, async (req, res) => {
  try {
    await Event.findByIdAndDelete(req.params.id);
    res.json({ success: true, message: 'Event deleted' });
  } catch (err) {
    res.json({ success: false, message: 'Failed to delete event.' });
  }
});

app.get('/student/announcements', async (req, res) => {
  try {
    const announcements = await Announcement.find().sort({ date: -1 });
    res.json({ success: true, announcements });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch announcements.' });
  }
});

app.get('/student/forum-topics', async (req, res) => {
  try {
    const topics = await ForumTopic.find().sort({ date: -1 });
    res.json({ success: true, topics });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch topics.' });
  }
});

app.get('/student/forum-topics/:id', async (req, res) => {
  try {
    const topic = await ForumTopic.findById(req.params.id);
    if (!topic) return res.json({ success: false, message: 'Topic not found.' });
    res.json({ success: true, topic });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch topic.' });
  }
});

app.post('/student/create-topic', authenticateJWT, async (req, res) => {
  try {
    const topic = new ForumTopic(req.body);
    await topic.save();
    res.json({ success: true, topic });
  } catch (err) {
    res.json({ success: false, message: 'Failed to create topic.' });
  }
});

app.post('/student/forum-topics/:id/reply', authenticateJWT, async (req, res) => {
  const { content, author } = req.body;
  try {
    const topic = await ForumTopic.findById(req.params.id);
    if (!topic) return res.json({ success: false, message: 'Topic not found.' });
    topic.replies.push({ content, author });
    await topic.save();
    res.json({ success: true, topic });
  } catch (err) {
    res.json({ success: false, message: 'Failed to post reply.' });
  }
});

app.post('/student/update-profile', authenticateJWT, async (req, res) => {
  try {
    const { email, currentPassword, newPassword } = req.body;
    const username = req.user.username;
    
    const user = await User.findOne({ username, role: 'student' });
    if (!user) return res.json({ success: false, message: 'Student not found.' });
    
    if (email) user.email = email;
    
    if (newPassword && currentPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) return res.json({ success: false, message: 'Current password is incorrect.' });
      user.password = await bcrypt.hash(newPassword, 10);
    }
    
    await user.save();
    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (err) {
    res.json({ success: false, message: 'Failed to update profile.' });
  }
});
// Instructor endpoints without /api prefix (to match frontend calls)
app.get('/instructor/profile', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  if (!username) {
    return res.json({ success: false, message: 'Username is required.' });
  }
  try {
    const user = await User.findOne({ username, role: 'instructor' }, '-password');
    if (!user) {
      return res.json({ success: false, message: 'Instructor not found.' });
    }
    // Count courses and students
    const courses = await Course.find({ instructor: username });
    let students = 0;
    if (courses.length > 0) {
      students = courses.reduce((sum, c) => sum + (c.enrolledStudents ? c.enrolledStudents.length : 0), 0);
    }
    res.json({
      success: true,
      profile: {
        username: user.username,
        email: user.email,
        role: user.role,
        courses: courses.length,
        students,
        joinDate: user.createdAt || user._id.getTimestamp()
      }
    });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch profile.' });
  }
});

app.get('/instructor/assignments', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  if (!username) {
    return res.json({ success: false, message: 'Username is required.' });
  }
  try {
    const assignments = await Assignment.find({ instructor: username }).populate('course');
    res.json({ success: true, assignments });
  } catch (err) {
    console.error('Error loading instructor assignments:', err);
    res.json({ success: false, message: 'Failed to fetch assignments.' });
  }
});

app.post('/instructor/assignments', authenticateJWT, async (req, res) => {
  const { title, courseId, description, dueDate, points, instructor, lectureVideo } = req.body;
  if (!title || !courseId || !description || !dueDate || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const assignment = new Assignment({ 
      title, 
      course: courseId, 
      description, 
      dueDate, 
      points: points || 100, 
      instructor, 
      lectureVideo 
    });
    await assignment.save();
    res.json({ success: true, assignment });
  } catch (err) {
    console.error('Error creating assignment:', err);
    res.json({ success: false, message: 'Failed to create assignment.' });
  }
});

app.post('/instructor/assignments/:id/upload', upload.array('files', 5), async (req, res) => {
  const { id } = req.params;
  try {
    const assignment = await Assignment.findById(id);
    if (!assignment) {
      return res.json({ success: false, message: 'Assignment not found.' });
    }
    const fileUrls = req.files ? req.files.map(f => `/uploads/${f.filename}`) : [];
    assignment.resourceFiles = (assignment.resourceFiles || []).concat(fileUrls);
    await assignment.save();
    res.json({ success: true, files: fileUrls });
  } catch (err) {
    console.error('File upload error:', err);
    res.json({ success: false, message: 'Failed to upload files.' });
  }
});

app.get('/instructor/courses/:id', authenticateJWT, async (req, res) => {
  try {
    const course = await Course.findById(req.params.id);
    if (!course) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    res.json({ success: true, course });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch course.' });
  }
});

app.put('/instructor/courses/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;
  const { title, description, startDate, category, instructor, videos } = req.body;
  if (!title || !description || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const course = await Course.findById(id);
    if (!course) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    if (course.instructor !== instructor) {
      return res.json({ success: false, message: 'Unauthorized.' });
    }
    
    course.title = title;
    course.description = description;
    if (startDate) course.startDate = startDate;
    if (category) course.category = category;
    if (videos) course.videos = videos;
    
    await course.save();
    res.json({ success: true, course });
  } catch (err) {
    console.error('Error updating course:', err);
    res.json({ success: false, message: 'Failed to update course.' });
  }
});

app.delete('/instructor/courses/:id', authenticateJWT, async (req, res) => {
  const { id } = req.params;
  try {
    const course = await Course.findById(id);
    if (!course) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    
    await Course.findByIdAndDelete(id);
    res.json({ success: true, message: 'Course deleted successfully.' });
  } catch (err) {
    console.error('Error deleting course:', err);
    res.json({ success: false, message: 'Failed to delete course.' });
  }
});

app.post('/instructor/courses/:id/upload-video', upload.array('videos', 5), async (req, res) => {
  const { id } = req.params;
  try {
    const course = await Course.findById(id);
    if (!course) {
      return res.json({ success: false, message: 'Course not found.' });
    }
    
    if (!req.files || req.files.length === 0) {
      return res.json({ success: false, message: 'No files were uploaded.' });
    }
    
    const videoUrls = req.files.map(f => `/uploads/${f.filename}`);
    course.videos = (course.videos || []).concat(videoUrls);
    await course.save();
    res.json({ success: true, videos: videoUrls });
  } catch (err) {
    console.error('Video upload error:', err);
    res.json({ success: false, message: 'Failed to upload videos.' });
  }
});

app.get('/instructor/next-class', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    // Find the next upcoming class event by this instructor
    const now = new Date();
    const ev = await Event.findOne({
      type: 'class',
      instructor: username,
      start: { $gte: now }
    }).sort({ start: 1 }).populate('course');

    if (!ev) return res.json({ success: false, message: 'No upcoming class' });
    const nextClass = {
      title: ev.title,
      date: ev.start,
      time: new Date(ev.start).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      platform: ev.platform || 'Online',
      link: ev.link,
      course: ev.course ? { id: ev.course._id, title: ev.course.title } : null
    };
    res.json({ success: true, nextClass });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch next class.' });
  }
});

app.get('/instructor/recent-activity', authenticateJWT, async (req, res) => {
  const { username } = req.query;
  try {
    // Mock recent activity data
    const activities = [
      {
        type: 'submission',
        description: 'John Doe submitted HTML Portfolio Project',
        timestamp: new Date(Date.now() - 3600000 * 2)
      },
      {
        type: 'enrollment',
        description: 'Mary Smith enrolled in Web Development Fundamentals',
        timestamp: new Date(Date.now() - 3600000 * 5)
      },
      {
        type: 'grade',
        description: 'You graded Jane Brown\'s Python Data Analysis assignment',
        timestamp: new Date(Date.now() - 86400000)
      }
    ];
    res.json({ success: true, activities });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch recent activity.' });
  }
});

app.post('/instructor/announcements', authenticateJWT, async (req, res) => {
  const { title, content, instructor } = req.body;
  if (!title || !content || !instructor) {
    return res.json({ success: false, message: 'All fields are required.' });
  }
  try {
    const announcement = new Announcement({ title, content, instructor });
    await announcement.save();
    res.json({ success: true, announcement });
  } catch (err) {
    res.json({ success: false, message: 'Failed to post announcement.' });
  }
});

app.get('/instructor/announcements', authenticateJWT, async (req, res) => {
  const { instructor } = req.query;
  try {
    let query = {};
    if (instructor) query.instructor = instructor;
    const announcements = await Announcement.find(query).sort({ date: -1 });
    res.json({ success: true, announcements });
  } catch (err) {
    res.json({ success: false, message: 'Failed to fetch announcements.' });
  }
});

app.post('/instructor/update-profile', authenticateJWT, async (req, res) => {
  try {
    const { username, email, currentPassword, newPassword } = req.body;
    
    const user = await User.findOne({ username, role: 'instructor' });
    if (!user) return res.json({ success: false, message: 'Instructor not found.' });
    
    if (email) user.email = email;
    
    if (newPassword && currentPassword) {
      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) return res.json({ success: false, message: 'Current password is incorrect.' });
      user.password = await bcrypt.hash(newPassword, 10);
    }
    
    await user.save();
    res.json({ success: true, message: 'Profile updated successfully' });
  } catch (err) {
    res.json({ success: false, message: 'Failed to update profile.' });
  }
});
// Fallback to index.html for any other route
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '..', 'index.html'));
});