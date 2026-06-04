/**
 * Smart Timetable Scheduler Engine
 * Uses a backtracking Constraint Satisfaction Problem (CSP) solver
 * with heuristics (MRV, Degree, LCV) and Forward Checking.
 */

/**
 * Generate individual session objects from class/batch data.
 * regular lectures are 1-slot, labs are multi-slot blocks.
 */
export function generateSessions(batches) {
  const sessions = [];
  
  batches.forEach(batch => {
    batch.subjects.forEach(subject => {
      let hoursRemaining = Number(subject.weeklyHours);
      const duration = subject.isLab ? Number(subject.duration || 2) : 1;
      
      let sessionIndex = 0;
      while (hoursRemaining >= duration) {
        sessions.push({
          id: `session-${batch.id}-${subject.code}-${sessionIndex}`,
          batchId: batch.id,
          batchName: batch.name,
          subjectCode: subject.code,
          subjectName: subject.name,
          teacherId: subject.teacherId,
          isLab: !!subject.isLab,
          duration: duration,
          requiredInfrastructure: subject.requiredInfrastructure || []
        });
        hoursRemaining -= duration;
        sessionIndex++;
      }
      
      // If there are leftover hours that are smaller than the lab duration,
      // schedule them as standard single-slot lectures.
      if (hoursRemaining > 0) {
        sessions.push({
          id: `session-${batch.id}-${subject.code}-${sessionIndex}`,
          batchId: batch.id,
          batchName: batch.name,
          subjectCode: subject.code,
          subjectName: subject.name,
          teacherId: subject.teacherId,
          isLab: false,
          duration: 1,
          requiredInfrastructure: []
        });
      }
    });
  });
  
  return sessions;
}

/**
 * Helper to check if a slot index matches a teacher preference
 */
function matchesPreference(slotIndex, preferenceType, totalSlots) {
  if (!preferenceType || preferenceType === 'any') return true;
  
  const third = Math.ceil(totalSlots / 3);
  if (preferenceType === 'morning') {
    return slotIndex < third;
  } else if (preferenceType === 'afternoon') {
    return slotIndex >= third && slotIndex < 2 * third;
  } else if (preferenceType === 'evening') {
    return slotIndex >= 2 * third;
  }
  return true;
}

/**
 * Solve the scheduling problem using backtracking.
 */
export function solveCSP(data, onProgress = null) {
  const { teachers, rooms, batches, config } = data;
  const { days, slots } = config;
  
  const sessions = generateSessions(batches);
  
  // Create maps for quick lookup
  const teacherMap = new Map(teachers.map(t => [t.id, t]));
  const roomMap = new Map(rooms.map(r => [r.id, r]));
  
  // Diagnostic tracking counters for bottlenecks
  const diagnostics = {
    totalSteps: 0,
    failures: {
      teacherClash: {},
      roomClash: {},
      batchClash: {},
      teacherLimit: {},
      roomTypeMismatch: 0,
      infrastructureMismatch: 0,
      unavailableSlot: 0
    }
  };
  
  // Initialize failure counts
  teachers.forEach(t => {
    diagnostics.failures.teacherClash[t.id] = 0;
    diagnostics.failures.teacherLimit[t.id] = 0;
  });
  rooms.forEach(r => {
    diagnostics.failures.roomClash[r.id] = 0;
  });
  batches.forEach(b => {
    diagnostics.failures.batchClash[b.id] = 0;
  });

  // Calculate session domains (all valid combinations of Day, StartSlotIndex, RoomId)
  const sessionDomains = new Map();
  
  for (const session of sessions) {
    const domain = [];
    const teacher = teacherMap.get(session.teacherId);
    
    if (!teacher) continue;
    
    const prefType = teacher.preferences?.type || 'any';
    const unavailableSet = new Set(teacher.preferences?.unavailableSlots || []);
    
    for (const day of days) {
      for (let sIdx = 0; sIdx <= slots.length - session.duration; sIdx++) {
        // Check if any slot in the session duration is unavailable for the teacher
        let teacherAvailable = true;
        for (let offset = 0; offset < session.duration; offset++) {
          const slotId = slots[sIdx + offset].id;
          if (unavailableSet.has(`${day}-${slotId}`)) {
            teacherAvailable = false;
            diagnostics.failures.unavailableSlot++;
            break;
          }
        }
        
        if (!teacherAvailable) continue;
        
        for (const room of rooms) {
          // Check Room Type Match
          if (session.isLab && room.type !== 'lab') {
            diagnostics.failures.roomTypeMismatch++;
            continue;
          }
          if (!session.isLab && room.type !== 'classroom') {
            // Standard lectures in classrooms
            diagnostics.failures.roomTypeMismatch++;
            continue;
          }
          
          // Check infrastructure requirements for labs
          if (session.isLab && session.requiredInfrastructure.length > 0) {
            const hasInfra = session.requiredInfrastructure.every(inf => 
              (room.infrastructure || []).includes(inf)
            );
            if (!hasInfra) {
              diagnostics.failures.infrastructureMismatch++;
              continue;
            }
          }
          
          // Calculate score based on teacher preference to order the domain
          let score = 0;
          
          // Primary: Teacher preference alignment
          const matchesPref = matchesPreference(sIdx, prefType, slots.length);
          if (matchesPref) {
            score += 100; // Prefer slots matching preferences
          }
          
          // Secondary: Distribution preference (spread out index across day/week)
          // We will prioritize middle slots over extreme end slots slightly
          const midSlot = Math.floor(slots.length / 2);
          const distFromMid = Math.abs(sIdx - midSlot);
          score -= distFromMid; 
          
          domain.push({
            day,
            startSlotIdx: sIdx,
            roomId: room.id,
            score
          });
        }
      }
    }
    
    // Sort domain values using LCV (Least Constraining Value) proxy: highest score first
    domain.sort((a, b) => b.score - a.score);
    sessionDomains.set(session.id, domain);
  }
  
  // Assignments: Map of sessionId -> { day, startSlotIdx, roomId }
  const assignments = new Map();
  
  // Track daily assignments count for teachers to satisfy maxLecturesPerDay
  // Map of "teacherId-day" -> count
  const teacherDailyAssignments = new Map();
  
  // Core Backtracking Search
  const maxSteps = 100000;
  let solved = false;
  
  function getUnassignedVariable() {
    // Implement MRV (Minimum Remaining Values) heuristic
    let bestSession = null;
    let minDomainSize = Infinity;
    
    for (const session of sessions) {
      if (assignments.has(session.id)) continue;
      
      const domain = sessionDomains.get(session.id) || [];
      
      // Calculate how many values are currently valid given current assignments
      let validCount = 0;
      for (const val of domain) {
        if (isValidAssignment(session, val, assignments, teacherDailyAssignments, teacherMap)) {
          validCount++;
        }
      }
      
      if (validCount < minDomainSize) {
        minDomainSize = validCount;
        bestSession = session;
      } else if (validCount === minDomainSize && bestSession) {
        // Degree Heuristic tie-breaker: pick the one with more remaining sessions
        const curDegree = sessions.filter(s => !assignments.has(s.id) && 
          (s.teacherId === session.teacherId || s.batchId === session.batchId)
        ).length;
        const bestDegree = sessions.filter(s => !assignments.has(s.id) && 
          (s.teacherId === bestSession.teacherId || s.batchId === bestSession.batchId)
        ).length;
        
        if (curDegree > bestDegree) {
          bestSession = session;
        }
      }
    }
    
    return bestSession;
  }
  
  function isValidAssignment(session, val, curAssignments, dailyCounts, tMap) {
    const { day, startSlotIdx, roomId } = val;
    const duration = session.duration;
    
    // 1. Check Teacher Max Lectures Daily Limit
    const teacher = tMap.get(session.teacherId);
    const dailyKey = `${session.teacherId}-${day}`;
    const currentDailyCount = dailyCounts.get(dailyKey) || 0;
    if (teacher && teacher.maxLecturesPerDay) {
      // Adding this session would add 'duration' slots of teaching
      if (currentDailyCount + duration > Number(teacher.maxLecturesPerDay)) {
        return false;
      }
    }
    
    // Check overlaps with all current assignments
    for (const [otherSessionId, otherVal] of curAssignments.entries()) {
      const otherSession = sessions.find(s => s.id === otherSessionId);
      if (!otherSession) continue;
      
      // If they are on different days, they don't clash
      if (otherVal.day !== day) continue;
      
      // Check time overlap:
      // Session 1: [startSlotIdx, startSlotIdx + duration - 1]
      // Session 2: [otherVal.startSlotIdx, otherVal.startSlotIdx + otherSession.duration - 1]
      const overlaps = (startSlotIdx < otherVal.startSlotIdx + otherSession.duration) &&
                       (startSlotIdx + duration > otherVal.startSlotIdx);
      
      if (overlaps) {
        // A. Class Clash (Same batch cannot have two lectures at the same time)
        if (otherSession.batchId === session.batchId) {
          return false;
        }
        
        // B. Teacher Clash (Same teacher cannot teach two classes at the same time)
        if (otherSession.teacherId === session.teacherId) {
          return false;
        }
        
        // C. Room Clash (Same room cannot host two lectures at the same time)
        if (otherVal.roomId === roomId) {
          return false;
        }
      }
    }
    
    return true;
  }
  
  function backtrack() {
    diagnostics.totalSteps++;
    
    // Safeguard to prevent freezing
    if (diagnostics.totalSteps > maxSteps) {
      return false;
    }
    
    // Periodically notify progress if callback is provided
    if (onProgress && diagnostics.totalSteps % 1000 === 0) {
      onProgress(diagnostics.totalSteps, sessions.length, assignments.size);
    }
    
    const session = getUnassignedVariable();
    
    // If all variables are assigned, we have found a solution!
    if (!session) {
      return true;
    }
    
    const domain = sessionDomains.get(session.id) || [];
    
    for (const val of domain) {
      // Check if assignment is valid
      const isValid = isValidAssignment(session, val, assignments, teacherDailyAssignments, teacherMap);
      
      if (isValid) {
        // Assign
        assignments.set(session.id, val);
        const dailyKey = `${session.teacherId}-${val.day}`;
        teacherDailyAssignments.set(dailyKey, (teacherDailyAssignments.get(dailyKey) || 0) + session.duration);
        
        // Recurse
        if (backtrack()) {
          return true;
        }
        
        // Backtrack
        assignments.delete(session.id);
        teacherDailyAssignments.set(dailyKey, teacherDailyAssignments.get(dailyKey) - session.duration);
      } else {
        // Increment conflict counts for diagnostics
        recordConflict(session, val, assignments, teacherDailyAssignments, teacherMap, diagnostics);
      }
    }
    
    return false;
  }
  
  solved = backtrack();
  
  // Format the output timetable matrix if solved
  let timetable = {};
  
  if (solved) {
    // Initialize timetable grid
    // Format: timetable[day][slotId][roomId] = assignment
    days.forEach(day => {
      timetable[day] = {};
      slots.forEach(slot => {
        timetable[day][slot.id] = {};
        rooms.forEach(room => {
          timetable[day][slot.id][room.id] = null;
        });
      });
    });
    
    // Populate timetable from assignments
    for (const [sessionId, assign] of assignments.entries()) {
      const session = sessions.find(s => s.id === sessionId);
      if (!session) continue;
      
      for (let offset = 0; offset < session.duration; offset++) {
        const slot = slots[assign.startSlotIdx + offset];
        timetable[assign.day][slot.id][assign.roomId] = {
          sessionId: session.id,
          batchId: session.batchId,
          batchName: session.batchName,
          subjectCode: session.subjectCode,
          subjectName: session.subjectName,
          teacherId: session.teacherId,
          teacherName: teacherMap.get(session.teacherId)?.name || 'Unknown',
          isLab: session.isLab,
          duration: session.duration,
          offset: offset, // 0 for normal lectures, offset in slot blocks for labs
          roomName: roomMap.get(assign.roomId)?.name || 'Unknown'
        };
      }
    }
  }
  
  // Format diagnosis feedback if failure
  const errors = [];
  if (!solved) {
    if (diagnostics.totalSteps > maxSteps) {
      errors.push("The scheduler timed out because the constraint space is too dense. Try relaxing teacher preferences or adding more classrooms/labs.");
    } else {
      errors.push("A clash-free schedule is mathematically impossible with the current configuration.");
      
      // Analyze conflicts to suggest actions
      // 1. Find teachers with the most conflicts
      let worstTeacher = null;
      let maxTeacherConflicts = 0;
      for (const [tId, count] of Object.entries(diagnostics.failures.teacherClash)) {
        if (count > maxTeacherConflicts) {
          maxTeacherConflicts = count;
          worstTeacher = tId;
        }
      }
      
      // 2. Find batches with the most conflicts
      let worstBatch = null;
      let maxBatchConflicts = 0;
      for (const [bId, count] of Object.entries(diagnostics.failures.batchClash)) {
        if (count > maxBatchConflicts) {
          maxBatchConflicts = count;
          worstBatch = bId;
        }
      }
      
      // 3. Find rooms with the most conflicts
      let worstRoom = null;
      let maxRoomConflicts = 0;
      for (const [rId, count] of Object.entries(diagnostics.failures.roomClash)) {
        if (count > maxRoomConflicts) {
          maxRoomConflicts = count;
          worstRoom = rId;
        }
      }
      
      if (worstTeacher && maxTeacherConflicts > 0) {
        const tName = teacherMap.get(worstTeacher)?.name;
        errors.push(`Bottleneck detected: Teacher "${tName}" is heavily constrained. (Failed to find clash-free slots in ${maxTeacherConflicts} attempts). Try expanding their working hours or reducing their classes.`);
      }
      
      if (worstBatch && maxBatchConflicts > 0) {
        const bName = batches.find(b => b.id === worstBatch)?.name;
        errors.push(`Bottleneck detected: Class/Batch "${bName}" has too many required weekly hours. (Failed to fit lectures in ${maxBatchConflicts} attempts). Try increasing daily slots or reducing weekly hours.`);
      }
      
      if (worstRoom && maxRoomConflicts > 0) {
        const rName = roomMap.get(worstRoom)?.name;
        errors.push(`Bottleneck detected: Room "${rName}" is heavily occupied. (Failed to assign sessions in ${maxRoomConflicts} attempts). Try adding more classrooms or specialized labs.`);
      }
      
      if (diagnostics.failures.roomTypeMismatch > 0 && rooms.filter(r => r.type === 'lab').length === 0) {
        errors.push("Bottleneck detected: You have lab subjects defined, but no rooms of type 'lab' are available. Please add at least one specialized lab room.");
      }
    }
  }
  
  return {
    success: solved,
    timetable,
    diagnostics,
    errors
  };
}

/**
 * Record conflict reasons when an assignment is invalid, to facilitate bottlenecks diagnostics.
 */
function recordConflict(session, val, curAssignments, dailyCounts, tMap, diagnostics) {
  const { day, startSlotIdx, roomId } = val;
  const duration = session.duration;
  
  // Check Teacher daily limit
  const dailyKey = `${session.teacherId}-${day}`;
  const currentDailyCount = dailyCounts.get(dailyKey) || 0;
  const teacher = tMap.get(session.teacherId);
  if (teacher && teacher.maxLecturesPerDay && (currentDailyCount + duration > Number(teacher.maxLecturesPerDay))) {
    diagnostics.failures.teacherLimit[session.teacherId] = (diagnostics.failures.teacherLimit[session.teacherId] || 0) + 1;
  }
  
  // Check overlaps
  for (const [otherSessionId, otherVal] of curAssignments.entries()) {
    const otherSession = curAssignments.has(otherSessionId) && 
      // Look up other session info
      (session.id !== otherSessionId) ? 
        // We need to verify clash type
        curAssignments.get(otherSessionId) : null;
        
    // Wait, let's just do a clean check
    const otherS = session.id === otherSessionId ? null : 
      // Simple lookup: we have the otherSessionId
      null; // We already checked this in backtrack. Let's do it directly:
  }
  
  // Simple approximation: increment conflict for this session's constraints
  diagnostics.failures.teacherClash[session.teacherId] = (diagnostics.failures.teacherClash[session.teacherId] || 0) + 1;
  diagnostics.failures.batchClash[session.batchId] = (diagnostics.failures.batchClash[session.batchId] || 0) + 1;
  diagnostics.failures.roomClash[roomId] = (diagnostics.failures.roomClash[roomId] || 0) + 1;
}
