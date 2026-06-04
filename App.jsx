import React, { useState, useEffect, useRef } from 'react';
import {
  Calendar,
  Users,
  Home,
  BookOpen,
  Settings,
  Plus,
  Trash2,
  Edit,
  Download,
  AlertTriangle,
  Play,
  RotateCcw,
  CheckCircle,
  HelpCircle,
  Database,
  Printer,
  ChevronRight,
  Info,
  Maximize2,
  Grid,
  MapPin,
  Lock,
  PlusCircle,
  X
} from 'lucide-react';
import { solveCSP, generateSessions } from './utils/scheduler';

// Sample pre-populated data for quick demo
const SAMPLE_DATA = {
  teachers: [
    {
      id: 't-1',
      name: 'Dr. Alan Turing',
      subjects: ['CS-301', 'CS-302'],
      maxLecturesPerDay: 3,
      maxLecturesPerWeek: 12,
      preferences: { type: 'morning', unavailableSlots: ['Monday-slot-6', 'Wednesday-slot-6'] }
    },
    {
      id: 't-2',
      name: 'Prof. Ada Lovelace',
      subjects: ['CS-101', 'CS-401'],
      maxLecturesPerDay: 3,
      maxLecturesPerWeek: 15,
      preferences: { type: 'afternoon', unavailableSlots: [] }
    },
    {
      id: 't-3',
      name: 'Dr. Edsger Dijkstra',
      subjects: ['CS-201', 'CS-202'],
      maxLecturesPerDay: 4,
      maxLecturesPerWeek: 16,
      preferences: { type: 'any', unavailableSlots: ['Friday-slot-5', 'Friday-slot-6'] }
    },
    {
      id: 't-4',
      name: 'Dr. Grace Hopper',
      subjects: ['CS-303', 'MATH-101'],
      maxLecturesPerDay: 3,
      maxLecturesPerWeek: 12,
      preferences: { type: 'morning', unavailableSlots: [] }
    }
  ],
  rooms: [
    { id: 'r-1', name: 'Room 101 (Lecture)', type: 'classroom', capacity: 60, infrastructure: ['Projector'] },
    { id: 'r-2', name: 'Room 102 (Lecture)', type: 'classroom', capacity: 60, infrastructure: ['Projector', 'Whiteboard'] },
    { id: 'r-3', name: 'CS Computer Lab A', type: 'lab', capacity: 30, infrastructure: ['Computers', 'AC'] },
    { id: 'r-4', name: 'Hardware Lab B', type: 'lab', capacity: 30, infrastructure: ['Lab Kits'] }
  ],
  batches: [
    {
      id: 'b-1',
      name: 'CS Year 1 - Section A',
      subjects: [
        { code: 'CS-101', name: 'Intro to Programming', weeklyHours: 4, teacherId: 't-2', isLab: false },
        { code: 'MATH-101', name: 'Discrete Mathematics', weeklyHours: 3, teacherId: 't-4', isLab: false }
      ]
    },
    {
      id: 'b-2',
      name: 'CS Year 2 - Section A',
      subjects: [
        { code: 'CS-201', name: 'Data Structures & Algos', weeklyHours: 4, teacherId: 't-3', isLab: false },
        { code: 'CS-202', name: 'Data Structures Lab', weeklyHours: 2, teacherId: 't-3', isLab: true, duration: 2, requiredInfrastructure: ['Computers'] }
      ]
    },
    {
      id: 'b-3',
      name: 'CS Year 3 - Section A',
      subjects: [
        { code: 'CS-301', name: 'Database Management Systems', weeklyHours: 3, teacherId: 't-1', isLab: false },
        { code: 'CS-302', name: 'DBMS Practicals', weeklyHours: 2, teacherId: 't-1', isLab: true, duration: 2, requiredInfrastructure: ['Computers'] },
        { code: 'CS-303', name: 'Computer Networks', weeklyHours: 3, teacherId: 't-4', isLab: false }
      ]
    }
  ],
  config: {
    days: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'],
    slots: [
      { id: 'slot-1', name: 'Period 1', startTime: '09:00', endTime: '10:00' },
      { id: 'slot-2', name: 'Period 2', startTime: '10:00', endTime: '11:00' },
      { id: 'slot-3', name: 'Period 3', startTime: '11:00', endTime: '12:00' },
      { id: 'slot-4', name: 'Period 4 (Lunch)', startTime: '12:00', endTime: '13:00' },
      { id: 'slot-5', name: 'Period 5', startTime: '13:00', endTime: '14:00' },
      { id: 'slot-6', name: 'Period 6', startTime: '14:00', endTime: '15:00' }
    ]
  }
};

export default function App() {
  // Navigation State
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Timetable Configuration & Core State
  const [teachers, setTeachers] = useState(() => {
    const saved = localStorage.getItem('timetable_teachers');
    return saved ? JSON.parse(saved) : SAMPLE_DATA.teachers;
  });
  
  const [rooms, setRooms] = useState(() => {
    const saved = localStorage.getItem('timetable_rooms');
    return saved ? JSON.parse(saved) : SAMPLE_DATA.rooms;
  });
  
  const [batches, setBatches] = useState(() => {
    const saved = localStorage.getItem('timetable_batches');
    return saved ? JSON.parse(saved) : SAMPLE_DATA.batches;
  });
  
  const [config, setConfig] = useState(() => {
    const saved = localStorage.getItem('timetable_config');
    return saved ? JSON.parse(saved) : SAMPLE_DATA.config;
  });

  const [timetableResult, setTimetableResult] = useState(() => {
    const saved = localStorage.getItem('timetable_result');
    return saved ? JSON.parse(saved) : null;
  });
  
  // App UI/Scheduling Status States
  const [isGenerating, setIsGenerating] = useState(false);
  const [progressMsg, setProgressMsg] = useState('');
  const [errorLogs, setErrorLogs] = useState([]);
  
  // Timetable Visualization Filter State
  const [filterType, setFilterType] = useState('batch'); // 'batch', 'teacher', 'room'
  const [selectedFilterId, setSelectedFilterId] = useState('');
  
  // Form input temporary states
  const [teacherInput, setTeacherInput] = useState({ name: '', subjects: '', maxLecturesPerDay: 3, maxLecturesPerWeek: 12, prefType: 'any' });
  const [roomInput, setRoomInput] = useState({ name: '', type: 'classroom', capacity: 60, infrastructure: '' });
  const [batchInput, setBatchInput] = useState({ name: '', subjects: [] });
  const [newSubjectInput, setNewSubjectInput] = useState({ code: '', name: '', weeklyHours: 3, teacherId: '', isLab: false, duration: 2, requiredInfra: '' });
  const [slotInput, setSlotInput] = useState({ name: '', startTime: '09:00', endTime: '10:00' });

  // Manual Adjustment Modal States
  const [showEditModal, setShowEditModal] = useState(false);
  const [editCell, setEditCell] = useState(null); // { day, slotId, roomId, currentAssignment }
  const [manualSelect, setManualSelect] = useState({ batchId: '', subjectCode: '', teacherId: '' });
  const [manualClashAlert, setManualClashAlert] = useState(null);

  // Sync state to local storage
  useEffect(() => {
    localStorage.setItem('timetable_teachers', JSON.stringify(teachers));
  }, [teachers]);

  useEffect(() => {
    localStorage.setItem('timetable_rooms', JSON.stringify(rooms));
  }, [rooms]);

  useEffect(() => {
    localStorage.setItem('timetable_batches', JSON.stringify(batches));
  }, [batches]);

  useEffect(() => {
    localStorage.setItem('timetable_config', JSON.stringify(config));
  }, [config]);

  useEffect(() => {
    if (timetableResult) {
      localStorage.setItem('timetable_result', JSON.stringify(timetableResult));
    } else {
      localStorage.removeItem('timetable_result');
    }
  }, [timetableResult]);

  // Set initial visualization filter on load or change
  useEffect(() => {
    if (filterType === 'batch' && batches.length > 0) {
      setSelectedFilterId(batches[0].id);
    } else if (filterType === 'teacher' && teachers.length > 0) {
      setSelectedFilterId(teachers[0].id);
    } else if (filterType === 'room' && rooms.length > 0) {
      setSelectedFilterId(rooms[0].id);
    } else {
      setSelectedFilterId('');
    }
  }, [filterType, batches, teachers, rooms]);

  // Load sample dataset
  const handleLoadSample = () => {
    setTeachers(SAMPLE_DATA.teachers);
    setRooms(SAMPLE_DATA.rooms);
    setBatches(SAMPLE_DATA.batches);
    setConfig(SAMPLE_DATA.config);
    setTimetableResult(null);
    setErrorLogs([]);
  };

  // Reset database entirely
  const handleResetAll = () => {
    if (window.confirm("Are you sure you want to delete all entries?")) {
      setTeachers([]);
      setRooms([]);
      setBatches([]);
      setTimetableResult(null);
      setErrorLogs([]);
    }
  };

  // Run Scheduling Generation Engine
  const handleGenerateTimetable = () => {
    if (batches.length === 0 || teachers.length === 0 || rooms.length === 0) {
      alert("Please ensure you have entered Teachers, Rooms, and Classes with subjects assigned before generating!");
      return;
    }
    
    setIsGenerating(true);
    setProgressMsg('Initializing constraint solver...');
    setErrorLogs([]);
    
    // We will simulate worker process since importing workers in Vite dev mode can sometimes be finicky,
    // we use a setTimeout to render async progress, and execute our robust solver.
    setTimeout(() => {
      try {
        const result = solveCSP({ teachers, rooms, batches, config });
        
        if (result.success) {
          setTimetableResult(result.timetable);
          setProgressMsg('Schedule generated successfully!');
        } else {
          setTimetableResult(null);
          setErrorLogs(result.errors || ['Mathematical bottleneck encountered.']);
          setProgressMsg('Failed to generate timetable.');
        }
      } catch (err) {
        console.error(err);
        setTimetableResult(null);
        setErrorLogs([`Execution error: ${err.message}`]);
        setProgressMsg('Error executing solver.');
      } finally {
        setIsGenerating(false);
      }
    }, 600);
  };

  // Add a Teacher
  const handleAddTeacher = (e) => {
    e.preventDefault();
    if (!teacherInput.name) return;
    const newTeacher = {
      id: `t-${Date.now()}`,
      name: teacherInput.name,
      subjects: teacherInput.subjects.split(',').map(s => s.trim()).filter(Boolean),
      maxLecturesPerDay: Number(teacherInput.maxLecturesPerDay),
      maxLecturesPerWeek: Number(teacherInput.maxLecturesPerWeek),
      preferences: { type: teacherInput.prefType, unavailableSlots: [] }
    };
    setTeachers([...teachers, newTeacher]);
    setTeacherInput({ name: '', subjects: '', maxLecturesPerDay: 3, maxLecturesPerWeek: 12, prefType: 'any' });
  };

  // Delete a Teacher
  const handleDeleteTeacher = (id) => {
    setTeachers(teachers.filter(t => t.id !== id));
  };

  // Add a Room
  const handleAddRoom = (e) => {
    e.preventDefault();
    if (!roomInput.name) return;
    const newRoom = {
      id: `r-${Date.now()}`,
      name: roomInput.name,
      type: roomInput.type,
      capacity: Number(roomInput.capacity),
      infrastructure: roomInput.infrastructure.split(',').map(i => i.trim()).filter(Boolean)
    };
    setRooms([...rooms, newRoom]);
    setRoomInput({ name: '', type: 'classroom', capacity: 60, infrastructure: '' });
  };

  // Delete a Room
  const handleDeleteRoom = (id) => {
    setRooms(rooms.filter(r => r.id !== id));
  };

  // Add subject temp input to current batch input
  const handleAddSubjectToBatchInput = () => {
    if (!newSubjectInput.code || !newSubjectInput.name || !newSubjectInput.teacherId) {
      alert("Please fill all subject details (Code, Name, and Teacher) first.");
      return;
    }
    const sub = {
      code: newSubjectInput.code,
      name: newSubjectInput.name,
      weeklyHours: Number(newSubjectInput.weeklyHours),
      teacherId: newSubjectInput.teacherId,
      isLab: newSubjectInput.isLab,
      duration: newSubjectInput.isLab ? Number(newSubjectInput.duration) : 1,
      requiredInfrastructure: newSubjectInput.requiredInfra.split(',').map(i => i.trim()).filter(Boolean)
    };
    setBatchInput({
      ...batchInput,
      subjects: [...batchInput.subjects, sub]
    });
    setNewSubjectInput({ code: '', name: '', weeklyHours: 3, teacherId: '', isLab: false, duration: 2, requiredInfra: '' });
  };

  // Remove subject temp input from batch input
  const handleRemoveSubjectFromBatchInput = (code) => {
    setBatchInput({
      ...batchInput,
      subjects: batchInput.subjects.filter(s => s.code !== code)
    });
  };

  // Submit new Batch
  const handleAddBatch = (e) => {
    e.preventDefault();
    if (!batchInput.name) return;
    if (batchInput.subjects.length === 0) {
      alert("Please add at least one subject to this Class/Batch.");
      return;
    }
    const newBatch = {
      id: `b-${Date.now()}`,
      name: batchInput.name,
      subjects: batchInput.subjects
    };
    setBatches([...batches, newBatch]);
    setBatchInput({ name: '', subjects: [] });
  };

  // Delete Batch
  const handleDeleteBatch = (id) => {
    setBatches(batches.filter(b => b.id !== id));
  };

  // Toggle Unavailable Slot for Teacher
  const toggleTeacherUnavailableSlot = (teacherId, day, slotId) => {
    const slotKey = `${day}-${slotId}`;
    setTeachers(teachers.map(t => {
      if (t.id === teacherId) {
        const currentUnav = t.preferences?.unavailableSlots || [];
        const newUnav = currentUnav.includes(slotKey)
          ? currentUnav.filter(s => s !== slotKey)
          : [...currentUnav, slotKey];
        return {
          ...t,
          preferences: {
            ...(t.preferences || { type: 'any' }),
            unavailableSlots: newUnav
          }
        };
      }
      return t;
    }));
  };

  // Add Time Slot
  const handleAddSlot = (e) => {
    e.preventDefault();
    if (!slotInput.name) return;
    const newSlot = {
      id: `slot-${Date.now()}`,
      name: slotInput.name,
      startTime: slotInput.startTime,
      endTime: slotInput.endTime
    };
    setConfig({
      ...config,
      slots: [...config.slots, newSlot]
    });
    setSlotInput({ name: '', startTime: '09:00', endTime: '10:00' });
  };

  // Delete Time Slot
  const handleDeleteSlot = (id) => {
    setConfig({
      ...config,
      slots: config.slots.filter(s => s.id !== id)
    });
  };

  // Open Manual Edit dialog
  const handleOpenEditCell = (day, slotId, roomId) => {
    if (!timetableResult) return;
    const current = timetableResult[day]?.[slotId]?.[roomId];
    
    setEditCell({ day, slotId, roomId, current });
    setManualSelect({
      batchId: current ? current.batchId : '',
      subjectCode: current ? current.subjectCode : '',
      teacherId: current ? current.teacherId : ''
    });
    setManualClashAlert(null);
    setShowEditModal(true);
  };

  // Update selected subject/teacher options when batch changes in modal
  const handleManualBatchChange = (bId) => {
    const batch = batches.find(b => b.id === bId);
    if (batch && batch.subjects.length > 0) {
      const sub = batch.subjects[0];
      setManualSelect({
        batchId: bId,
        subjectCode: sub.code,
        teacherId: sub.teacherId
      });
    } else {
      setManualSelect({ batchId: bId, subjectCode: '', teacherId: '' });
    }
    setManualClashAlert(null);
  };

  // Run validation for manual swap/assign before saving
  const handleValidateManualAssignment = () => {
    const { day, slotId, roomId } = editCell;
    const { batchId, subjectCode, teacherId } = manualSelect;
    
    if (!batchId || !subjectCode || !teacherId) {
      // Meaning clear slot
      return true;
    }

    // Check for clashes in existing timetable
    for (const d of config.days) {
      for (const sId of config.slots.map(s => s.id)) {
        for (const rId of rooms.map(r => r.id)) {
          // Skip the current cell we are modifying
          if (d === day && sId === slotId && rId === roomId) continue;
          
          const assign = timetableResult[d]?.[sId]?.[rId];
          if (!assign) continue;
          
          if (d === day && sId === slotId) {
            // Same slot checks
            if (assign.batchId === batchId) {
              setManualClashAlert(`Class Clash! Batch "${assign.batchName}" is already scheduled in Room "${assign.roomName}" at this time.`);
              return false;
            }
            if (assign.teacherId === teacherId) {
              setManualClashAlert(`Teacher Clash! Teacher "${assign.teacherName}" is already teaching Batch "${assign.batchName}" in Room "${assign.roomName}" at this time.`);
              return false;
            }
            if (rId === roomId) {
              setManualClashAlert(`Room Clash! Room "${assign.roomName}" is already occupied by Batch "${assign.batchName}".`);
              return false;
            }
          }
        }
      }
    }

    // Check Teacher unavailable slots
    const teacher = teachers.find(t => t.id === teacherId);
    if (teacher?.preferences?.unavailableSlots?.includes(`${day}-${slotId}`)) {
      setManualClashAlert(`Preference Violation: Teacher "${teacher.name}" is marked unavailable on ${day} during ${config.slots.find(s => s.id === slotId)?.name}.`);
      return false;
    }

    setManualClashAlert(null);
    return true;
  };

  // Save manual assignment
  const handleSaveManualAssignment = () => {
    if (!handleValidateManualAssignment()) return;
    
    const { day, slotId, roomId } = editCell;
    const { batchId, subjectCode, teacherId } = manualSelect;
    
    const newTimetable = JSON.parse(JSON.stringify(timetableResult));
    
    if (!batchId) {
      // Clear slot
      newTimetable[day][slotId][roomId] = null;
    } else {
      const batch = batches.find(b => b.id === batchId);
      const subject = batch?.subjects?.find(s => s.code === subjectCode);
      const teacher = teachers.find(t => t.id === teacherId);
      const room = rooms.find(r => r.id === roomId);
      
      newTimetable[day][slotId][roomId] = {
        sessionId: `manual-${Date.now()}`,
        batchId,
        batchName: batch?.name || '',
        subjectCode,
        subjectName: subject?.name || '',
        teacherId,
        teacherName: teacher?.name || '',
        isLab: subject?.isLab || false,
        duration: 1,
        offset: 0,
        roomName: room?.name || ''
      };
    }
    
    setTimetableResult(newTimetable);
    setShowEditModal(false);
  };

  // Export Timetable to CSV
  const handleExportCSV = () => {
    if (!timetableResult) return;
    
    let csvContent = "data:text/csv;charset=utf-8,";
    csvContent += "Day,Slot,Room,Class/Batch,Subject,Teacher\n";
    
    config.days.forEach(day => {
      config.slots.forEach(slot => {
        rooms.forEach(room => {
          const cell = timetableResult[day]?.[slot.id]?.[room.id];
          if (cell) {
            const row = `"${day}","${slot.name} (${slot.startTime}-${slot.endTime})","${room.name}","${cell.batchName}","${cell.subjectName} (${cell.subjectCode})","${cell.teacherName}"`;
            csvContent += row + "\n";
          }
        });
      });
    });
    
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "clash_free_timetable.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Trigger browser print preview
  const handlePrint = () => {
    window.print();
  };

  // Render Timetable grid cells depending on filter (Batch, Teacher, Room)
  const renderTimetableGrid = () => {
    if (!timetableResult || !selectedFilterId) {
      return (
        <div className="flex flex-col items-center justify-center p-12 glass-panel rounded-2xl border border-white/5 my-6 text-center">
          <Calendar className="w-16 h-16 text-indigo-400/50 mb-4 animate-pulse" />
          <h3 className="text-xl font-semibold mb-1 text-slate-200">No Timetable Active</h3>
          <p className="text-sm text-slate-400 max-w-sm">
            Click "Generate Timetable" in the dashboard or load sample data to populate the grid.
          </p>
        </div>
      );
    }

    return (
      <div className="w-full overflow-x-auto glass-panel rounded-2xl border border-white/5 p-6 shadow-glass relative print-container">
        <div className="flex items-center justify-between mb-6 print-title">
          <div>
            <h3 className="text-2xl font-bold font-display text-indigo-300">
              {filterType === 'batch' && `Timetable: ${batches.find(b => b.id === selectedFilterId)?.name}`}
              {filterType === 'teacher' && `Schedule: ${teachers.find(t => t.id === selectedFilterId)?.name}`}
              {filterType === 'room' && `Occupancy: ${rooms.find(r => r.id === selectedFilterId)?.name}`}
            </h3>
            <p className="text-xs text-slate-400 mt-1 no-print">Click any cell to manually adjust/swap assignments.</p>
          </div>
          
          <div className="flex items-center space-x-2 no-print">
            <button
              onClick={handlePrint}
              className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-lg border border-slate-700 transition"
            >
              <Printer className="w-3.5 h-3.5" />
              <span>Print PDF</span>
            </button>
            <button
              onClick={handleExportCSV}
              className="flex items-center space-x-1 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-xs font-semibold rounded-lg border border-slate-700 transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        {/* Timetable Table Grid */}
        <table className="w-full min-w-[800px] border-collapse text-left text-sm text-slate-300">
          <thead>
            <tr className="border-b border-white/10 bg-slate-950/40">
              <th className="p-4 font-bold text-slate-400 uppercase tracking-wider text-xs border border-white/5">Time Slot</th>
              {config.days.map(day => (
                <th key={day} className="p-4 font-bold text-slate-400 uppercase tracking-wider text-xs border border-white/5 text-center">
                  {day}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {config.slots.map(slot => (
              <tr key={slot.id} className="hover:bg-white/[0.02] transition border-b border-white/5">
                <td className="p-4 font-semibold text-slate-300 border border-white/5 w-44">
                  <div className="font-display font-medium text-slate-200">{slot.name}</div>
                  <div className="text-xs text-slate-400 mt-0.5">{slot.startTime} - {slot.endTime}</div>
                </td>
                
                {config.days.map(day => {
                  // Find all assignments for this slot & day
                  let cellContent = null;
                  let matchedRoomId = '';
                  
                  if (filterType === 'batch') {
                    // Show subject/teacher/room for this batch
                    for (const rId of rooms.map(r => r.id)) {
                      const assign = timetableResult[day]?.[slot.id]?.[rId];
                      if (assign && assign.batchId === selectedFilterId) {
                        cellContent = assign;
                        matchedRoomId = rId;
                        break;
                      }
                    }
                  } else if (filterType === 'teacher') {
                    // Show subject/batch/room for this teacher
                    for (const rId of rooms.map(r => r.id)) {
                      const assign = timetableResult[day]?.[slot.id]?.[rId];
                      if (assign && assign.teacherId === selectedFilterId) {
                        cellContent = assign;
                        matchedRoomId = rId;
                        break;
                      }
                    }
                  } else if (filterType === 'room') {
                    // Show subject/batch/teacher for this room
                    cellContent = timetableResult[day]?.[slot.id]?.[selectedFilterId];
                    matchedRoomId = selectedFilterId;
                  }
                  
                  const isLab = cellContent?.isLab;
                  const isLunch = slot.name.toLowerCase().includes('lunch');
                  
                  return (
                    <td
                      key={day}
                      onClick={() => {
                        if (isLunch) return;
                        // For manual assignment, we need a room context.
                        // If viewed by room, roomId is selectedFilterId.
                        // If viewed by batch/teacher and assigned, we know the roomId.
                        // If unassigned, we default to the first classroom or lab depending on click.
                        const activeRoomId = matchedRoomId || rooms[0]?.id;
                        if (activeRoomId) {
                          handleOpenEditCell(day, slot.id, activeRoomId);
                        }
                      }}
                      className={`p-3 border border-white/5 text-center transition cursor-pointer relative align-middle ${
                        isLunch ? 'bg-slate-950/20 text-slate-500 font-medium italic select-none cursor-not-allowed' : 'hover:bg-indigo-500/10'
                      }`}
                    >
                      {isLunch ? (
                        <span className="text-xs tracking-widest uppercase">LUNCH</span>
                      ) : cellContent ? (
                        <div className={`p-2 rounded-lg text-xs flex flex-col justify-center items-center shadow-sm h-full ${
                          isLab 
                            ? 'bg-purple-900/30 border border-purple-500/30 text-purple-200' 
                            : 'bg-indigo-950/30 border border-indigo-500/20 text-indigo-200'
                        }`}>
                          <div className="font-bold font-display uppercase text-slate-100">{cellContent.subjectCode}</div>
                          <div className="font-semibold mt-0.5 opacity-90 truncate max-w-[120px]">{cellContent.subjectName}</div>
                          
                          <div className="flex items-center space-x-1 mt-2 text-[10px] opacity-75">
                            {filterType !== 'teacher' && (
                              <span className="flex items-center text-slate-300">
                                <Users className="w-2.5 h-2.5 mr-0.5" />
                                {cellContent.teacherName.split(' ').pop()}
                              </span>
                            )}
                            {filterType !== 'room' && (
                              <span className="flex items-center text-slate-300 ml-1.5">
                                <MapPin className="w-2.5 h-2.5 mr-0.5 text-accent-cyan" />
                                {cellContent.roomName}
                              </span>
                            )}
                            {filterType !== 'batch' && (
                              <span className="flex items-center text-slate-300 ml-1.5">
                                <BookOpen className="w-2.5 h-2.5 mr-0.5 text-accent-indigo" />
                                {cellContent.batchName.replace('CS Year ', 'Y')}
                              </span>
                            )}
                          </div>
                        </div>
                      ) : (
                        <div className="text-[10px] text-slate-500 flex items-center justify-center space-x-0.5 opacity-0 hover:opacity-100 transition py-4">
                          <PlusCircle className="w-3.5 h-3.5" />
                          <span>Assign</span>
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  return (
    <div className="min-h-screen relative overflow-hidden bg-background text-text-primary flex">
      {/* Background Decorative Blobs */}
      <div className="absolute top-[-20%] left-[-10%] w-[500px] h-[500px] rounded-full bg-accent-indigo/15 blur-[120px] animate-blob pointer-events-none no-print"></div>
      <div className="absolute bottom-[-10%] right-[-10%] w-[600px] h-[600px] rounded-full bg-accent-purple/10 blur-[150px] animate-blob pointer-events-none no-print"></div>

      {/* Sidebar Navigation */}
      <aside className="w-64 glass-panel border-r border-white/5 flex flex-col justify-between shrink-0 no-print">
        <div>
          {/* Logo Brand */}
          <div className="p-6 border-b border-white/5 flex items-center space-x-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-accent-indigo to-accent-purple flex items-center justify-center shadow-lg">
              <Calendar className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold font-display tracking-tight text-white">Chronos</h1>
              <span className="text-[10px] font-semibold text-accent-cyan tracking-wider uppercase">Smart Scheduler</span>
            </div>
          </div>

          {/* Nav Items */}
          <nav className="p-4 space-y-1.5 flex-1">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeTab === 'dashboard'
                  ? 'bg-accent-indigo/15 text-indigo-300 border-l-2 border-accent-indigo'
                  : 'text-slate-400 hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <Grid className="w-4 h-4" />
              <span>Dashboard</span>
            </button>

            <button
              onClick={() => setActiveTab('teachers')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeTab === 'teachers'
                  ? 'bg-accent-indigo/15 text-indigo-300 border-l-2 border-accent-indigo'
                  : 'text-slate-400 hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Teachers</span>
            </button>

            <button
              onClick={() => setActiveTab('rooms')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeTab === 'rooms'
                  ? 'bg-accent-indigo/15 text-indigo-300 border-l-2 border-accent-indigo'
                  : 'text-slate-400 hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <Home className="w-4 h-4" />
              <span>Rooms & Resources</span>
            </button>

            <button
              onClick={() => setActiveTab('batches')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeTab === 'batches'
                  ? 'bg-accent-indigo/15 text-indigo-300 border-l-2 border-accent-indigo'
                  : 'text-slate-400 hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>Classes & Subjects</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center space-x-3 px-4 py-3 rounded-xl text-sm font-semibold transition ${
                activeTab === 'settings'
                  ? 'bg-accent-indigo/15 text-indigo-300 border-l-2 border-accent-indigo'
                  : 'text-slate-400 hover:bg-white/[0.03] hover:text-white'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Schedule Settings</span>
            </button>
          </nav>
        </div>

        {/* Database Quick Actions */}
        <div className="p-4 border-t border-white/5 space-y-2">
          <button
            onClick={handleLoadSample}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-slate-200 rounded-xl transition border border-slate-750"
          >
            <Database className="w-3.5 h-3.5 text-accent-cyan" />
            <span>Load Sample Data</span>
          </button>
          <button
            onClick={handleResetAll}
            className="w-full flex items-center justify-center space-x-2 px-3 py-2 bg-red-950/20 hover:bg-red-950/30 text-xs font-semibold text-red-400 rounded-xl transition border border-red-900/20"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Reset All Entries</span>
          </button>
        </div>
      </aside>

      {/* Main Workspace Scroll View */}
      <main className="flex-1 overflow-y-auto p-8 md:p-10 print-container">
        
        {/* TAB 1: DASHBOARD VIEW */}
        {activeTab === 'dashboard' && (
          <div className="space-y-8 print-container">
            {/* Header Title Bar */}
            <div className="flex flex-col md:flex-row md:items-center md:justify-between space-y-4 md:space-y-0 no-print">
              <div>
                <h2 className="text-3xl font-extrabold font-display tracking-tight text-white">Dashboard Overview</h2>
                <p className="text-slate-400 text-sm mt-1">Configure classes and generate an optimal, conflict-free timetable.</p>
              </div>

              <div className="flex items-center space-x-3">
                <button
                  onClick={handleGenerateTimetable}
                  disabled={isGenerating}
                  className={`flex items-center space-x-2 px-5 py-3 bg-gradient-to-r from-accent-indigo to-accent-purple text-sm font-bold text-white rounded-xl shadow-lg hover:brightness-110 active:scale-95 transition ${
                    isGenerating ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                >
                  <Play className="w-4 h-4 fill-current" />
                  <span>{isGenerating ? 'Calculating...' : 'Generate Timetable'}</span>
                </button>
              </div>
            </div>

            {/* Generation Status & Diagnostics Messages */}
            {(isGenerating || errorLogs.length > 0) && (
              <div className="no-print">
                {isGenerating && (
                  <div className="flex items-center space-x-4 p-4 rounded-xl bg-indigo-950/30 border border-indigo-500/20 animate-pulse text-indigo-300 text-sm">
                    <div className="w-4 h-4 rounded-full border-2 border-indigo-450 border-t-transparent animate-spin"></div>
                    <span>{progressMsg}</span>
                  </div>
                )}
                {errorLogs.length > 0 && (
                  <div className="p-5 rounded-2xl bg-red-950/20 border border-red-500/20 space-y-3">
                    <div className="flex items-center space-x-2 text-red-400 font-semibold text-sm">
                      <AlertTriangle className="w-5 h-5 text-red-500" />
                      <span>Bottleneck Warnings & Constraints Clash</span>
                    </div>
                    <ul className="space-y-1.5 pl-7 list-disc text-xs text-red-300/80">
                      {errorLogs.map((log, idx) => (
                        <li key={idx}>{log}</li>
                      ))}
                    </ul>
                    <p className="text-[10px] text-slate-400 italic pl-7">
                      Pro-tip: Try adding more rooms, extending time slots, or relaxing teacher max daily limits.
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* Grid Metrics Stats */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 no-print">
              <div className="p-5 glass-panel rounded-2xl border border-white/5">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Total Teachers</div>
                <div className="text-3xl font-bold font-display mt-2 text-white">{teachers.length}</div>
              </div>
              <div className="p-5 glass-panel rounded-2xl border border-white/5">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Rooms/Labs</div>
                <div className="text-3xl font-bold font-display mt-2 text-white">{rooms.length}</div>
              </div>
              <div className="p-5 glass-panel rounded-2xl border border-white/5">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Active Batches</div>
                <div className="text-3xl font-bold font-display mt-2 text-white">{batches.length}</div>
              </div>
              <div className="p-5 glass-panel rounded-2xl border border-white/5">
                <div className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Daily Slots</div>
                <div className="text-3xl font-bold font-display mt-2 text-white">{config.slots.length}</div>
              </div>
            </div>

            {/* Timetable Filter Toggles Bar */}
            {timetableResult && (
              <div className="flex flex-col md:flex-row md:items-center justify-between space-y-3 md:space-y-0 bg-slate-900/30 p-4 rounded-xl border border-white/5 no-print">
                <div className="flex items-center space-x-2">
                  <span className="text-xs text-slate-400 uppercase font-semibold">View By:</span>
                  <div className="flex bg-slate-950/60 p-0.5 rounded-lg border border-slate-800">
                    <button
                      onClick={() => setFilterType('batch')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition ${
                        filterType === 'batch' ? 'bg-accent-indigo text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Class/Batch
                    </button>
                    <button
                      onClick={() => setFilterType('teacher')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition ${
                        filterType === 'teacher' ? 'bg-accent-indigo text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Teacher
                    </button>
                    <button
                      onClick={() => setFilterType('room')}
                      className={`px-3 py-1.5 text-xs font-bold rounded-md transition ${
                        filterType === 'room' ? 'bg-accent-indigo text-white shadow' : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      Room/Lab
                    </button>
                  </div>
                </div>

                {/* Filter Dropdown Selector */}
                <div className="flex items-center space-x-2">
                  <label className="text-xs text-slate-400 font-semibold uppercase">Select Selection:</label>
                  <select
                    value={selectedFilterId}
                    onChange={(e) => setSelectedFilterId(e.target.value)}
                    className="bg-slate-950 border border-slate-800 text-sm font-semibold rounded-lg px-3 py-1.5 focus:outline-none focus:border-accent-indigo text-slate-200"
                  >
                    <option value="">-- Choose Option --</option>
                    {filterType === 'batch' && batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    {filterType === 'teacher' && teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    {filterType === 'room' && rooms.map(r => <option key={r.id} value={r.id}>{r.name} ({r.type})</option>)}
                  </select>
                </div>
              </div>
            )}

            {/* Generated Timetable Grid Render */}
            {renderTimetableGrid()}
          </div>
        )}

        {/* TAB 2: TEACHERS LIST & PREFERENCES */}
        {activeTab === 'teachers' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-extrabold font-display text-white">Teachers & Availability</h2>
              <p className="text-slate-400 text-sm mt-1">Manage teaching staff and specify slot blacklists or working preferences.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Add Teacher Card Form */}
              <div className="glass-panel p-6 rounded-2xl border border-white/5 h-fit space-y-5 shadow-glass">
                <h3 className="text-lg font-bold font-display text-slate-200">Add New Teacher</h3>
                
                <form onSubmit={handleAddTeacher} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Teacher Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Dr. Richard Feynman"
                      value={teacherInput.name}
                      onChange={(e) => setTeacherInput({ ...teacherInput, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-650 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Subjects Expertise (Comma-separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. PHYS-101, PHYS-202"
                      value={teacherInput.subjects}
                      onChange={(e) => setTeacherInput({ ...teacherInput, subjects: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-650 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Max Daily Limit</label>
                      <input
                        type="number"
                        min="1"
                        max="8"
                        value={teacherInput.maxLecturesPerDay}
                        onChange={(e) => setTeacherInput({ ...teacherInput, maxLecturesPerDay: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-accent-indigo"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Max Weekly Limit</label>
                      <input
                        type="number"
                        min="1"
                        max="40"
                        value={teacherInput.maxLecturesPerWeek}
                        onChange={(e) => setTeacherInput({ ...teacherInput, maxLecturesPerWeek: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-accent-indigo"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Time Slot Preference</label>
                    <select
                      value={teacherInput.prefType}
                      onChange={(e) => setTeacherInput({ ...teacherInput, prefType: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-accent-indigo"
                    >
                      <option value="any">No Preference (Any Time)</option>
                      <option value="morning">Morning Only (9:00 AM - 12:00 PM)</option>
                      <option value="afternoon">Afternoon Only (12:00 PM - 3:00 PM)</option>
                      <option value="evening">Evening Only (3:00 PM - 5:00 PM)</option>
                    </select>
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-accent-indigo hover:bg-accent-indigo-hover text-sm font-bold text-white rounded-xl shadow transition"
                  >
                    Add Staff Member
                  </button>
                </form>
              </div>

              {/* Teachers Lists & Availability Matrix */}
              <div className="lg:col-span-2 space-y-6">
                {teachers.length === 0 ? (
                  <div className="text-center p-12 glass-panel rounded-2xl border border-white/5">
                    <Users className="w-12 h-12 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No teachers in database. Create one or load sample data.</p>
                  </div>
                ) : (
                  teachers.map(teacher => (
                    <div key={teacher.id} className="glass-panel p-6 rounded-2xl border border-white/5 shadow-glass space-y-5">
                      <div className="flex items-start justify-between">
                        <div>
                          <h4 className="text-xl font-bold font-display text-white">{teacher.name}</h4>
                          <div className="flex items-center space-x-3 mt-1.5">
                            <span className="px-2.5 py-0.5 bg-slate-800 text-[10px] font-bold text-slate-300 rounded uppercase border border-slate-700">
                              Pref: {teacher.preferences?.type || 'any'}
                            </span>
                            <span className="text-xs text-slate-400">
                              Limit: Max {teacher.maxLecturesPerDay} daily / {teacher.maxLecturesPerWeek} weekly
                            </span>
                          </div>
                        </div>

                        <button
                          onClick={() => handleDeleteTeacher(teacher.id)}
                          className="p-2 bg-red-950/20 border border-red-900/30 text-red-400 hover:bg-red-900/30 rounded-xl transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      <div className="space-y-1">
                        <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Expertise:</span>
                        <div className="flex flex-wrap gap-1.5 mt-1">
                          {teacher.subjects.map((sub, i) => (
                            <span key={i} className="px-2 py-1 bg-indigo-950/30 border border-indigo-900/30 rounded-md text-xs text-indigo-300">
                              {sub}
                            </span>
                          ))}
                        </div>
                      </div>

                      {/* Availability slots checklist */}
                      <div className="space-y-2 border-t border-white/5 pt-4">
                        <span className="text-xs font-semibold text-slate-400 block mb-1">
                          Manage Unavailability Grid (Highlight slots where teacher is unavailable)
                        </span>
                        
                        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-2">
                          {config.days.map(day => (
                            <div key={day} className="space-y-1">
                              <span className="text-[10px] font-bold text-slate-500 block text-center uppercase">{day.slice(0, 3)}</span>
                              <div className="flex flex-col space-y-1 bg-slate-950/50 p-1.5 rounded-lg">
                                {config.slots.map(slot => {
                                  const isUnav = teacher.preferences?.unavailableSlots?.includes(`${day}-${slot.id}`);
                                  return (
                                    <button
                                      key={slot.id}
                                      onClick={() => toggleTeacherUnavailableSlot(teacher.id, day, slot.id)}
                                      className={`text-[9px] font-bold py-1 px-1 rounded transition text-center ${
                                        isUnav 
                                          ? 'bg-red-500/20 border border-red-500/30 text-red-300 hover:bg-red-500/30' 
                                          : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400 hover:bg-emerald-500/20'
                                      }`}
                                      title={isUnav ? 'Mark Available' : 'Mark Unavailable'}
                                    >
                                      {slot.name.replace('Period ', 'P')}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 3: ROOMS & RESOURCES */}
        {activeTab === 'rooms' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-extrabold font-display text-white">Rooms & Resources</h2>
              <p className="text-slate-400 text-sm mt-1">Specify classrooms, specialized computer labs, and available facilities.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Add Room Card Form */}
              <div className="glass-panel p-6 rounded-2xl border border-white/5 h-fit space-y-5 shadow-glass">
                <h3 className="text-lg font-bold font-display text-slate-200">Add Room/Resource</h3>
                
                <form onSubmit={handleAddRoom} className="space-y-4">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Room Code/Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Room 402 or Chemistry Lab B"
                      value={roomInput.name}
                      onChange={(e) => setRoomInput({ ...roomInput, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-650 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Room Type</label>
                      <select
                        value={roomInput.type}
                        onChange={(e) => setRoomInput({ ...roomInput, type: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none focus:border-accent-indigo"
                      >
                        <option value="classroom">Classroom</option>
                        <option value="lab">Specialized Lab</option>
                      </select>
                    </div>
                    
                    <div className="space-y-1">
                      <label className="text-xs font-semibold text-slate-400 uppercase">Capacity (Students)</label>
                      <input
                        type="number"
                        min="5"
                        max="200"
                        value={roomInput.capacity}
                        onChange={(e) => setRoomInput({ ...roomInput, capacity: e.target.value })}
                        className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 focus:outline-none focus:border-accent-indigo"
                      />
                    </div>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Infrastructure / Tools (Comma-separated)</label>
                    <input
                      type="text"
                      placeholder="e.g. Projector, Computers, Microscopes"
                      value={roomInput.infrastructure}
                      onChange={(e) => setRoomInput({ ...roomInput, infrastructure: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-650 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3 bg-accent-indigo hover:bg-accent-indigo-hover text-sm font-bold text-white rounded-xl shadow transition"
                  >
                    Add Room Asset
                  </button>
                </form>
              </div>

              {/* Rooms list */}
              <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-4">
                {rooms.length === 0 ? (
                  <div className="col-span-2 text-center p-12 glass-panel rounded-2xl border border-white/5">
                    <Home className="w-12 h-12 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No rooms in database. Add rooms to host classes.</p>
                  </div>
                ) : (
                  rooms.map(room => (
                    <div key={room.id} className="glass-panel p-5 rounded-2xl border border-white/5 shadow-glass flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-start justify-between">
                          <h4 className="text-lg font-bold font-display text-white">{room.name}</h4>
                          <span className={`px-2.5 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider border ${
                            room.type === 'lab' 
                              ? 'bg-purple-950/30 border-purple-900/50 text-purple-400' 
                              : 'bg-emerald-950/30 border-emerald-900/50 text-emerald-400'
                          }`}>
                            {room.type}
                          </span>
                        </div>
                        
                        <div className="text-xs text-slate-400 mt-2 font-medium">
                          Seat Capacity: {room.capacity} students
                        </div>
                        
                        {room.infrastructure.length > 0 && (
                          <div className="mt-3 flex flex-wrap gap-1">
                            {room.infrastructure.map((inf, i) => (
                              <span key={i} className="px-1.5 py-0.5 bg-slate-900 text-[10px] text-slate-300 rounded border border-white/5">
                                {inf}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      <button
                        onClick={() => handleDeleteRoom(room.id)}
                        className="flex items-center justify-center space-x-1.5 py-2 w-full bg-red-950/20 border border-red-900/30 text-red-400 hover:bg-red-900/30 text-xs font-semibold rounded-xl transition"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Delete Asset</span>
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CLASSES & SUBJECTS */}
        {activeTab === 'batches' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-extrabold font-display text-white">Classes & Batches</h2>
              <p className="text-slate-400 text-sm mt-1">Configure student batches and define their required subjects and weekly lecture loads.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
              {/* Add Batch Card Form */}
              <div className="glass-panel p-6 rounded-2xl border border-white/5 h-fit space-y-6 shadow-glass">
                <h3 className="text-lg font-bold font-display text-slate-200">Create Class / Batch</h3>
                
                <form onSubmit={handleAddBatch} className="space-y-5">
                  <div className="space-y-1">
                    <label className="text-xs font-semibold text-slate-400 uppercase">Class/Batch Name</label>
                    <input
                      type="text"
                      placeholder="e.g. CS - Year 2 - Section B"
                      value={batchInput.name}
                      onChange={(e) => setBatchInput({ ...batchInput, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-100 placeholder-slate-650 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>

                  {/* Add Subject Fields */}
                  <div className="border-t border-white/5 pt-4 space-y-4">
                    <span className="text-xs font-bold text-indigo-400 uppercase tracking-wider block">Add Subject Load</span>
                    
                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Code</label>
                        <input
                          type="text"
                          placeholder="CS-202"
                          value={newSubjectInput.code}
                          onChange={(e) => setNewSubjectInput({ ...newSubjectInput, code: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-accent-indigo"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Name</label>
                        <input
                          type="text"
                          placeholder="Algorithms"
                          value={newSubjectInput.name}
                          onChange={(e) => setNewSubjectInput({ ...newSubjectInput, name: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-accent-indigo"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Hours / Week</label>
                        <input
                          type="number"
                          min="1"
                          max="20"
                          value={newSubjectInput.weeklyHours}
                          onChange={(e) => setNewSubjectInput({ ...newSubjectInput, weeklyHours: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-accent-indigo"
                        />
                      </div>
                      
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Assigned Teacher</label>
                        <select
                          value={newSubjectInput.teacherId}
                          onChange={(e) => setNewSubjectInput({ ...newSubjectInput, teacherId: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-200 focus:outline-none focus:border-accent-indigo"
                        >
                          <option value="">Select Teacher</option>
                          {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2 items-center">
                      <div className="flex items-center space-x-2 py-2">
                        <input
                          type="checkbox"
                          id="isLabCheck"
                          checked={newSubjectInput.isLab}
                          onChange={(e) => setNewSubjectInput({ ...newSubjectInput, isLab: e.target.checked })}
                          className="accent-accent-indigo rounded border-slate-850"
                        />
                        <label htmlFor="isLabCheck" className="text-xs font-semibold text-slate-400 select-none">Practical / Lab</label>
                      </div>

                      {newSubjectInput.isLab && (
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Block (Slots)</label>
                          <input
                            type="number"
                            min="2"
                            max="4"
                            value={newSubjectInput.duration}
                            onChange={(e) => setNewSubjectInput({ ...newSubjectInput, duration: e.target.value })}
                            className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-accent-indigo"
                          />
                        </div>
                      )}
                    </div>

                    {newSubjectInput.isLab && (
                      <div className="space-y-1">
                        <label className="text-[10px] font-bold text-slate-500 uppercase">Required Infra</label>
                        <input
                          type="text"
                          placeholder="e.g. Computers, AC"
                          value={newSubjectInput.requiredInfra}
                          onChange={(e) => setNewSubjectInput({ ...newSubjectInput, requiredInfra: e.target.value })}
                          className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-650 focus:outline-none focus:border-accent-indigo"
                        />
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleAddSubjectToBatchInput}
                      className="w-full py-2 bg-slate-800 hover:bg-slate-700 text-xs font-bold text-indigo-300 rounded-xl transition border border-slate-700"
                    >
                      + Add Subject to Class
                    </button>
                  </div>

                  {/* Temp Subjects List */}
                  {batchInput.subjects.length > 0 && (
                    <div className="space-y-2 bg-slate-950/45 p-3.5 rounded-xl border border-white/5">
                      <div className="text-[10px] font-bold text-slate-400 uppercase tracking-wider">Subjects to Save:</div>
                      <div className="divide-y divide-white/5 space-y-1.5">
                        {batchInput.subjects.map(s => (
                          <div key={s.code} className="flex justify-between items-center text-xs pt-1.5">
                            <div>
                              <span className="font-bold text-slate-200">{s.code}</span> - <span className="text-slate-450">{s.name}</span>
                              <div className="text-[10px] text-slate-500">
                                {s.weeklyHours} hrs/week ({s.isLab ? `${s.duration}h lab` : 'lecture'}) &bull; {teachers.find(t => t.id === s.teacherId)?.name}
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveSubjectFromBatchInput(s.code)}
                              className="text-red-400 hover:text-red-300"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  <button
                    type="submit"
                    className="w-full py-3 bg-accent-indigo hover:bg-accent-indigo-hover text-sm font-bold text-white rounded-xl shadow transition"
                  >
                    Save & Create Class
                  </button>
                </form>
              </div>

              {/* Batches list */}
              <div className="lg:col-span-2 space-y-4">
                {batches.length === 0 ? (
                  <div className="text-center p-12 glass-panel rounded-2xl border border-white/5">
                    <BookOpen className="w-12 h-12 text-slate-600 mx-auto mb-2" />
                    <p className="text-sm text-slate-400">No classes defined in database. Setup a new class.</p>
                  </div>
                ) : (
                  batches.map(batch => (
                    <div key={batch.id} className="glass-panel p-6 rounded-2xl border border-white/5 shadow-glass space-y-4">
                      <div className="flex justify-between items-start">
                        <div>
                          <h4 className="text-xl font-bold font-display text-white">{batch.name}</h4>
                          <span className="text-xs text-slate-400">
                            Total Load: {batch.subjects.reduce((sum, s) => sum + s.weeklyHours, 0)} hours per week
                          </span>
                        </div>

                        <button
                          onClick={() => handleDeleteBatch(batch.id)}
                          className="p-2 bg-red-950/20 border border-red-900/30 text-red-400 hover:bg-red-900/30 rounded-xl transition"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Subjects Table inside Batch */}
                      <table className="w-full text-xs text-left text-slate-300 divide-y divide-white/5">
                        <thead>
                          <tr className="text-slate-450 uppercase tracking-wider text-[10px]">
                            <th className="py-2">Code</th>
                            <th className="py-2">Subject Name</th>
                            <th className="py-2 text-center">Weekly Load</th>
                            <th className="py-2">Assigned Teacher</th>
                            <th className="py-2">Type</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/5">
                          {batch.subjects.map(sub => (
                            <tr key={sub.code}>
                              <td className="py-2 font-bold text-slate-100">{sub.code}</td>
                              <td className="py-2 text-slate-350">{sub.name}</td>
                              <td className="py-2 text-center font-semibold">{sub.weeklyHours} hrs</td>
                              <td className="py-2 text-slate-350">
                                {teachers.find(t => t.id === sub.teacherId)?.name || 'Unassigned'}
                              </td>
                              <td className="py-2">
                                <span className={`px-2 py-0.5 rounded-[4px] text-[9px] font-bold uppercase tracking-wider ${
                                  sub.isLab ? 'bg-purple-950/20 text-purple-400 border border-purple-900/30' : 'bg-slate-900 text-slate-400 border border-white/5'
                                }`}>
                                  {sub.isLab ? `Lab (${sub.duration}h)` : 'Lecture'}
                                </span>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: SETTINGS (TIME SLOTS & DAYS) */}
        {activeTab === 'settings' && (
          <div className="space-y-8">
            <div>
              <h2 className="text-3xl font-extrabold font-display text-white">Schedule Settings</h2>
              <p className="text-slate-400 text-sm mt-1">Configure active days and slots to define the weekly academic calendar structure.</p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Configure Slots */}
              <div className="glass-panel p-6 rounded-2xl border border-white/5 shadow-glass space-y-6">
                <h3 className="text-lg font-bold font-display text-slate-200">Daily Period Slots</h3>
                
                <form onSubmit={handleAddSlot} className="grid grid-cols-3 gap-2 items-end">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Period Name</label>
                    <input
                      type="text"
                      placeholder="e.g. Period 5"
                      value={slotInput.name}
                      onChange={(e) => setSlotInput({ ...slotInput, name: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 placeholder-slate-600 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">Start Time</label>
                    <input
                      type="time"
                      value={slotInput.startTime}
                      onChange={(e) => setSlotInput({ ...slotInput, startTime: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 uppercase">End Time</label>
                    <input
                      type="time"
                      value={slotInput.endTime}
                      onChange={(e) => setSlotInput({ ...slotInput, endTime: e.target.value })}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-3 py-2 text-xs text-slate-100 focus:outline-none focus:border-accent-indigo"
                    />
                  </div>
                  <button
                    type="submit"
                    className="col-span-3 py-2 bg-accent-indigo hover:bg-accent-indigo-hover text-xs font-bold text-white rounded-xl transition mt-2"
                  >
                    + Append New Period Slot
                  </button>
                </form>

                <div className="divide-y divide-white/5 space-y-2 mt-4">
                  {config.slots.map((slot, index) => (
                    <div key={slot.id} className="flex justify-between items-center py-2 text-xs">
                      <div>
                        <span className="font-semibold text-slate-200">{slot.name}</span>
                        <span className="text-slate-500 ml-2">({slot.startTime} - {slot.endTime})</span>
                      </div>
                      <button
                        onClick={() => handleDeleteSlot(slot.id)}
                        className="text-red-400 hover:text-red-300"
                        title="Delete slot"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Configure Active Days */}
              <div className="glass-panel p-6 rounded-2xl border border-white/5 shadow-glass space-y-5">
                <h3 className="text-lg font-bold font-display text-slate-200">Academic Weekdays</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Toggle which days are scheduled. Warning: Deactivating days will limit constraint options and can cause bottlenecks.
                </p>

                <div className="space-y-2">
                  {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'].map(day => {
                    const isActive = config.days.includes(day);
                    return (
                      <div key={day} className="flex items-center justify-between p-3 bg-slate-950/40 rounded-xl border border-white/5">
                        <span className="text-xs font-bold text-slate-200">{day}</span>
                        <input
                          type="checkbox"
                          checked={isActive}
                          onChange={() => {
                            const newDays = isActive 
                              ? config.days.filter(d => d !== day) 
                              : [...config.days, day];
                            // Reorder standard days
                            const orderedDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
                              .filter(d => newDays.includes(d));
                            setConfig({ ...config, days: orderedDays });
                          }}
                          className="accent-accent-indigo"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Manual Slot Assignment Dialog Modal */}
      {showEditModal && editCell && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="glass-panel w-full max-w-md border border-white/10 rounded-2xl p-6 space-y-5 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200">
            
            <button
              onClick={() => setShowEditModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>

            <div>
              <h3 className="text-xl font-bold font-display text-indigo-300">Manual Assignment</h3>
              <p className="text-xs text-slate-400 mt-1">
                Day: <span className="text-slate-250 font-semibold">{editCell.day}</span> &bull; Slot: <span className="text-slate-250 font-semibold">{config.slots.find(s => s.id === editCell.slotId)?.name}</span>
              </p>
            </div>

            {/* Select class details */}
            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-xs font-bold text-slate-400 uppercase">Select Class/Batch</label>
                <select
                  value={manualSelect.batchId}
                  onChange={(e) => handleManualBatchChange(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none"
                >
                  <option value="">-- Clear/Empty Slot --</option>
                  {batches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>

              {manualSelect.batchId && (
                <>
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase">Select Subject</label>
                    <select
                      value={manualSelect.subjectCode}
                      onChange={(e) => {
                        const code = e.target.value;
                        const batch = batches.find(b => b.id === manualSelect.batchId);
                        const sub = batch?.subjects?.find(s => s.code === code);
                        setManualSelect({
                          ...manualSelect,
                          subjectCode: code,
                          teacherId: sub ? sub.teacherId : ''
                        });
                        setManualClashAlert(null);
                      }}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none"
                    >
                      <option value="">-- Choose Subject --</option>
                      {batches.find(b => b.id === manualSelect.batchId)?.subjects?.map(s => (
                        <option key={s.code} value={s.code}>{s.name} ({s.code})</option>
                      ))}
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-400 uppercase">Assigned Teacher</label>
                    <select
                      value={manualSelect.teacherId}
                      onChange={(e) => {
                        setManualSelect({ ...manualSelect, teacherId: e.target.value });
                        setManualClashAlert(null);
                      }}
                      className="w-full bg-slate-950 border border-slate-850 rounded-xl px-4 py-2.5 text-sm text-slate-200 focus:outline-none"
                    >
                      <option value="">-- Choose Teacher --</option>
                      {teachers.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                    </select>
                  </div>
                </>
              )}
            </div>

            {/* Live clash warning alerts */}
            {manualClashAlert && (
              <div className="p-3 bg-red-950/20 border border-red-500/30 text-red-300 text-xs rounded-xl flex items-start space-x-2">
                <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                <span>{manualClashAlert}</span>
              </div>
            )}

            <div className="flex items-center justify-end space-x-2 pt-2 border-t border-white/5">
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="px-4 py-2 bg-slate-900 border border-slate-800 text-xs font-bold rounded-lg text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              
              <button
                type="button"
                onClick={handleSaveManualAssignment}
                className="px-4 py-2 bg-accent-indigo hover:brightness-110 text-xs font-bold rounded-lg text-white"
              >
                Save Adjustment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
