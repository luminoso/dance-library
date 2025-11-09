import type { DanceVideo, AuditLogEntry, User, Filters, PaginatedResponse, FilterOptions } from '../types';
import { MOCK_API_DELAY_MS } from './constants';
import { BackendService, WriteResult } from './backend';

// Helper function for formatting time in logs
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export class MockBackendService implements BackendService {
  private _videos: DanceVideo[];
  private _users: User[];
  private _auditLog: AuditLogEntry[];

  constructor() {
    this._videos = [
      { id: 'v1', youtubeVideoId: '1otT9PSq5nE', danceName: 'Salsa', date: new Date('2024-05-10').toISOString(), dateAdded: new Date('2024-05-11T10:00:00Z').toISOString(), videoLength: 185, numberOfMoves: 3, moves: [ { id: 'm1', name: 'Basic Step', timestamp: 5 }, { id: 'm2', name: 'Cross-Body Lead', timestamp: 15 }, { id: 'm3', name: 'Open Break', timestamp: 28 } ], classLevel: 'Intermediate', description: 'A fun class focusing on partner work fundamentals and musicality.' },
      { id: 'v2', youtubeVideoId: 'C4i_RN_ItNE', danceName: 'Tango', date: new Date('2024-05-12').toISOString(), dateAdded: new Date('2024-05-12T11:00:00Z').toISOString(), videoLength: 320, numberOfMoves: 2, moves: [ { id: 'm4', name: 'Ocho Cortado', timestamp: 12 }, { id: 'm5', name: 'Salida', timestamp: 25 } ], event: 'Show 2024', description: 'Performance from the 2024 Annual Dance Show.' },
      { id: 'v3', youtubeVideoId: 'UJJw-r6o_dE', danceName: 'Bachata', date: new Date('2024-05-15').toISOString(), dateAdded: new Date('2024-05-16T12:00:00Z').toISOString(), videoLength: 240, numberOfMoves: 3, moves: [ { id: 'm6', name: 'Basic Sideways', timestamp: 18 }, { id: 'm7', name: 'Forward & Back', timestamp: 35 }, { id: 'm8', name: 'Turn Pattern', timestamp: 52 } ], classLevel: 'Beginner' },
      { id: 'v4', youtubeVideoId: '1otT9PSq5nE', danceName: 'Salsa', date: new Date('2024-05-17').toISOString(), dateAdded: new Date('2024-05-18T13:00:00Z').toISOString(), videoLength: 150, numberOfMoves: 2, moves: [ { id: 'm9', name: 'Right Turn', timestamp: 40 }, { id: 'm10', name: 'Copa', timestamp: 55 } ], classLevel: 'Advanced' },
      // Add more data for pagination testing
      ...Array.from({ length: 15 }, (_, i) => {
        const classDate = new Date(2024, 4, 20 + i);
        const addedDate = new Date(classDate.getTime() + 86400000); // 1 day after
        return {
            id: `v${i + 5}`,
            youtubeVideoId: 'dQw4w9WgXcQ',
            danceName: i % 3 === 0 ? 'Waltz' : 'Salsa',
            date: classDate.toISOString(),
            dateAdded: addedDate.toISOString(),
            videoLength: Math.floor(Math.random() * 541) + 60,
            numberOfMoves: 1,
            moves: [{ id: `m${i+11}`, name: 'Sample Move', timestamp: 10 }],
            ...(i % 5 === 0 ? { classLevel: 'Beginner' } : {}),
            ...(i % 5 === 2 ? { event: 'Christmas Show 2024' } : {})
        };
      })
    ];
    this._users = [
      { id: 'u1', name: 'Admin User', email: 'admin@example.com', status: 'approved', role: 'admin' },
      { id: 'u2', name: 'Pending User', email: 'pending@example.com', status: 'pending', role: 'user' },
      { id: 'u3', name: 'New User', email: 'new.user@example.com', status: 'approved', role: 'user' },
      { id: 'u4', name: 'Another User', email: 'another.user@x.com', status: 'approved', role: 'user' },
    ];
    this._auditLog = [];
  }
  
  private _simulateDelay = (ms: number = MOCK_API_DELAY_MS) => new Promise(res => setTimeout(res, ms));

  private _addAuditLog(action: string, userName: string): AuditLogEntry {
    const newLogEntry: AuditLogEntry = {
      id: crypto.randomUUID(),
      timestamp: new Date().toISOString(),
      user: userName,
      action,
    };
    this._auditLog.unshift(newLogEntry);
    return newLogEntry;
  }

  private _isAdmin(user: User): boolean {
    // In a real backend, you'd look up the user's role from a secure source (e.g., database).
    // Here, we trust the role from the user object passed from the context,
    // but the key is that this check happens in the "backend" layer.
    return user.role === 'admin';
  }

  async getVideo(id: string): Promise<DanceVideo | null> {
    await this._simulateDelay(50);
    return this._videos.find(v => v.id === id) || null;
  }

  async getFilteredData(filters: Filters, page: number, perPage: number): Promise<{ paginatedVideos: PaginatedResponse<DanceVideo>, filterOptions: FilterOptions }> {
    await this._simulateDelay();
    
    // This function mimics how a database query would work.
    const applyFilters = (videoList: DanceVideo[], currentFilters: Partial<Filters>): DanceVideo[] => {
      return videoList.filter(video => {
        const { generalSearch, danceType, move, dateRange, customDate, context } = currentFilters;
        
        const generalMatch = !generalSearch ||
          video.danceName.toLowerCase().includes(generalSearch.toLowerCase()) ||
          video.moves.some(m => m.name.toLowerCase().includes(generalSearch.toLowerCase()));

        const danceTypeMatch = !danceType || video.danceName.toLowerCase() === danceType.toLowerCase();
        
        const moveMatch = !move || video.moves.some(m => m.name.toLowerCase() === move.toLowerCase());

        const dateMatch = (() => {
          if (!dateRange) return true;
          const videoDate = new Date(video.date);
          const now = new Date();
          switch (dateRange) {
            case '2w': { const d = new Date(); d.setDate(now.getDate() - 14); return videoDate >= d; }
            case '2m': { const d = new Date(); d.setMonth(now.getMonth() - 2); return videoDate >= d; }
            case '6m': { const d = new Date(); d.setMonth(now.getMonth() - 6); return videoDate >= d; }
            case '1y': { const d = new Date(); d.setFullYear(now.getFullYear() - 1); return videoDate >= d; }
            case 'custom': return customDate ? video.date.startsWith(customDate) : true;
            default: return true;
          }
        })();

        const contextMatch = (() => {
          if (!context) return true;
          const [type, value] = context.split(':');
          if (type === 'class') return video.classLevel === value;
          if (type === 'event') return video.event === value;
          return false;
        })();
        
        return generalMatch && danceTypeMatch && moveMatch && dateMatch && contextMatch;
      });
    };
    
    // 1. Calculate final filtered list for pagination
    let finalFilteredVideos = applyFilters(this._videos, filters);
    
    // 2. Sort the final list
    const { sortBy } = filters;
    if (sortBy) {
        const [key, direction] = sortBy.split('_');
        const dir = direction === 'asc' ? 1 : -1;
        
        finalFilteredVideos.sort((a, b) => {
            let valA: any, valB: any;
            switch (key) {
                case 'dateAdded':
                    valA = new Date(a[key as 'dateAdded'] as string).getTime();
                    valB = new Date(b[key as 'dateAdded'] as string).getTime();
                    break;
                case 'videoLength':
                case 'numberOfMoves':
                    valA = a[key as keyof DanceVideo];
                    valB = b[key as keyof DanceVideo];
                    break;
                default:
                    return 0;
            }
            if (valA < valB) return -1 * dir;
            if (valA > valB) return 1 * dir;
            return 0;
        });
    }

    // 3. Paginate the final list
    const paginatedData = finalFilteredVideos.slice((page - 1) * perPage, page * perPage);
    const paginatedVideos: PaginatedResponse<DanceVideo> = { data: paginatedData, total: finalFilteredVideos.length };

    // 4. Calculate dynamic filter options based on partially filtered lists
    const baseForOptions = applyFilters(this._videos, { generalSearch: filters.generalSearch });

    // DANCES
    const videosForDanceDropdown = applyFilters(baseForOptions, { move: filters.move, context: filters.context });
    const danceCounts: { [key: string]: number } = {};
    videosForDanceDropdown.forEach(v => { danceCounts[v.danceName] = (danceCounts[v.danceName] || 0) + 1; });
    const dances = Object.entries(danceCounts).map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));

    // MOVES
    const videosForMoveDropdown = applyFilters(baseForOptions, { danceType: filters.danceType, context: filters.context });
    const moveCounts: { [key: string]: { name: string, dance: string, count: number } } = {};
    const uniqueVideosForMoveCount = new Set<string>();
    videosForMoveDropdown.forEach(v => {
        v.moves.forEach(m => {
            const key = `${m.name}|${v.danceName}`;
            if (!moveCounts[key]) moveCounts[key] = { name: m.name, dance: v.danceName, count: 0 };
            if(!uniqueVideosForMoveCount.has(`${key}|${v.id}`)) {
                moveCounts[key].count++;
                uniqueVideosForMoveCount.add(`${key}|${v.id}`);
            }
        });
    });
    const moves = Object.values(moveCounts).filter(move => !filters.danceType || move.dance === filters.danceType).sort((a, b) => a.name.localeCompare(b.name) || a.dance.localeCompare(b.dance));

    // CATEGORIES
    const videosForContextDropdown = applyFilters(baseForOptions, { danceType: filters.danceType, move: filters.move });
    const classLevelCounts: { [key: string]: number } = {};
    const eventCounts: { [key: string]: number } = {};
    videosForContextDropdown.forEach(v => {
        if (v.classLevel) classLevelCounts[v.classLevel] = (classLevelCounts[v.classLevel] || 0) + 1;
        if (v.event) eventCounts[v.event] = (eventCounts[v.event] || 0) + 1;
    });
    const classLevels = Object.entries(classLevelCounts).map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
    const events = Object.entries(eventCounts).map(([name, count]) => ({ name, count })).sort((a, b) => a.name.localeCompare(b.name));
    
    const filterOptions: FilterOptions = { dances, moves, classLevels, events };
    
    return { paginatedVideos, filterOptions };
  }
  
  async getUsers(filters: { status: 'all' | 'pending' | 'approved' | 'rejected'; }, page: number, perPage: number): Promise<PaginatedResponse<User>> {
    await this._simulateDelay();
    const filtered = filters.status === 'all' ? this._users : this._users.filter(u => u.status === filters.status);
    const paginatedData = filtered.slice((page - 1) * perPage, page * perPage);
    return { data: paginatedData, total: filtered.length };
  }

  async getAuditLog(page: number, perPage: number): Promise<PaginatedResponse<AuditLogEntry>> {
    await this._simulateDelay();
    const paginatedData = this._auditLog.slice((page - 1) * perPage, page * perPage);
    return { data: paginatedData, total: this._auditLog.length };
  }


  async login(credentials: { name: string; email: string; }): Promise<{ user: User | null; status: "approved" | "pending" | "rejected" | "new_pending"; newAuditLogEntry?: AuditLogEntry }> {
    await this._simulateDelay();
    const existingUser = this._users.find(u => u.email === credentials.email);
    
    if (existingUser) {
        if (existingUser.status === 'approved') {
            const newAuditLogEntry = this._addAuditLog(`User '${existingUser.name}' logged in.`, existingUser.name);
            return { user: existingUser, status: 'approved', newAuditLogEntry };
        }
        return { user: null, status: existingUser.status };
    } else {
        const newUser: User = { id: crypto.randomUUID(), ...credentials, status: 'pending', role: 'user' };
        this._users.push(newUser);
        const newAuditLogEntry = this._addAuditLog(`New user '${newUser.name}' registered and is pending approval.`, newUser.name);
        return { user: null, status: 'new_pending', newAuditLogEntry };
    }
  }

  async logout(user: User): Promise<{ newAuditLogEntry: AuditLogEntry | null }> {
    await this._simulateDelay();
    const newAuditLogEntry = this._addAuditLog(`User '${user.name}' logged out.`, user.name);
    return { newAuditLogEntry };
  }

  async addVideo(videoData: Omit<DanceVideo, "id" | "dateAdded" | "numberOfMoves">, user: User): Promise<WriteResult<{ newVideo: DanceVideo }>> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    
    const newVideo: DanceVideo = { 
        id: crypto.randomUUID(), 
        ...videoData,
        dateAdded: new Date().toISOString(),
        numberOfMoves: videoData.moves.length
    };
    this._videos.unshift(newVideo);
    const newAuditLogEntry = this._addAuditLog(`Uploaded video for dance: ${videoData.danceName}.`, user.name);
    return { newVideo, newAuditLogEntry };
  }
  
  async updateVideo(updatedVideo: DanceVideo, user: User): Promise<WriteResult<{ updatedVideo: DanceVideo }>> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");

    const originalVideo = this._videos.find(v => v.id === updatedVideo.id);
    if (!originalVideo) throw new Error("Video not found");

    let finalVideo: DanceVideo | null = null;
    this._videos = this._videos.map(v => {
      if (v.id === updatedVideo.id) {
        finalVideo = {
            ...updatedVideo,
            numberOfMoves: updatedVideo.moves.length,
            dateAdded: v.dateAdded, // Ensure dateAdded is not overwritten
        };
        return finalVideo;
      }
      return v;
    });

    if(!finalVideo) throw new Error("Video not found during update"); // Should not happen

    const changes: string[] = [];
    const finalVid = finalVideo!; // for type safety

    // Compare description
    if (originalVideo.description !== finalVid.description) {
      if (finalVid.description && !originalVideo.description) {
          changes.push(`added a description`);
      } else if (!finalVid.description && originalVideo.description) {
          changes.push(`removed the description`);
      } else if (finalVid.description && originalVideo.description) {
          changes.push(`updated the description`);
      }
    }

    // Compare categories
    if (originalVideo.classLevel !== finalVid.classLevel) {
        if (finalVid.classLevel) {
            changes.push(`set class level to "${finalVid.classLevel}"`);
        } else {
            changes.push(`removed class level "${originalVideo.classLevel}"`);
        }
    }
    if (originalVideo.event !== finalVid.event) {
        if (finalVid.event) {
            changes.push(`set event to "${finalVid.event}"`);
        } else {
            changes.push(`removed event "${originalVideo.event}"`);
        }
    }

    // Compare moves
    const originalMoves = new Map(originalVideo.moves.map(m => [m.id, m]));
    const finalMoves = new Map(finalVid.moves.map(m => [m.id, m]));

    finalMoves.forEach((move, id) => {
        if (!originalMoves.has(id)) {
            changes.push(`added move "${move.name}" at ${formatTime(move.timestamp)}`);
        } else {
            const originalMove = originalMoves.get(id)!;
            const moveChanges = [];
            if (originalMove.name !== move.name) {
                moveChanges.push(`renamed to "${move.name}"`);
            }
            if (originalMove.timestamp !== move.timestamp) {
                moveChanges.push(`timestamp changed to ${formatTime(move.timestamp)}`);
            }
            if (moveChanges.length > 0) {
                changes.push(`updated move "${originalMove.name}": ${moveChanges.join(' and ')}`);
            }
        }
    });

    originalMoves.forEach((move, id) => {
        if (!finalMoves.has(id)) {
            changes.push(`removed move "${move.name}"`);
        }
    });

    let action = `Updated video: ${finalVid.danceName}.`;
    if (changes.length > 0) {
        action += ` Changes: ${changes.join('; ')}.`;
    }

    const newAuditLogEntry = this._addAuditLog(action, user.name);
    return { updatedVideo: finalVid, newAuditLogEntry };
  }

  async deleteVideo(videoId: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    const videoToDelete = this._videos.find(v => v.id === videoId);
    if (!videoToDelete) throw new Error("Video not found");
    
    this._videos = this._videos.filter(v => v.id !== videoId);
    
    const newAuditLogEntry = this._addAuditLog(`Deleted video: ${videoToDelete.danceName}.`, user.name);
    return { newAuditLogEntry };
  }

  async renameTag(tagType: "dance" | "move", oldName: string, newName: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    if (tagType === 'dance') {
        this._videos = this._videos.map(v => v.danceName === oldName ? { ...v, danceName: newName } : v);
    } else {
        this._videos = this._videos.map(v => ({
            ...v,
            moves: v.moves.map(m => m.name === oldName ? { ...m, name: newName } : m)
        }));
    }
    const newAuditLogEntry = this._addAuditLog(`Renamed ${tagType} tag from "${oldName}" to "${newName}".`, user.name);
    return { newAuditLogEntry };
  }

  async mergeTags(tagType: "dance" | "move", sourceName: string, targetName: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    if (tagType === 'dance') {
        this._videos = this._videos.map(v => v.danceName === sourceName ? { ...v, danceName: targetName } : v);
    } else {
        this._videos = this._videos.map(v => ({
            ...v,
            moves: v.moves.map(m => m.name === sourceName ? { ...m, name: targetName } : m)
        }));
    }
    const newAuditLogEntry = this._addAuditLog(`Merged ${tagType} tag "${sourceName}" into "${targetName}".`, user.name);
    return { newAuditLogEntry };
  }

  async deleteTag(tagType: "dance" | "move", name: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    if (tagType === 'dance') {
        this._videos = this._videos.filter(v => v.danceName !== name);
    } else {
        this._videos = this._videos.map(v => ({
            ...v,
            moves: v.moves.filter(m => m.name !== name),
            numberOfMoves: v.moves.filter(m => m.name !== name).length,
        }));
    }
    const newAuditLogEntry = this._addAuditLog(`Deleted ${tagType} tag "${name}".`, user.name);
    return { newAuditLogEntry };
  }
  
  async renameCategory(categoryType: 'class' | 'event', oldName: string, newName: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    const key = categoryType === 'class' ? 'classLevel' : 'event';
    this._videos = this._videos.map(v => v[key] === oldName ? { ...v, [key]: newName } : v);
    const newAuditLogEntry = this._addAuditLog(`Renamed ${categoryType} category from "${oldName}" to "${newName}".`, user.name);
    return { newAuditLogEntry };
  }
  
  async mergeCategory(categoryType: 'class' | 'event', sourceName: string, targetName: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    const key = categoryType === 'class' ? 'classLevel' : 'event';
    this._videos = this._videos.map(v => v[key] === sourceName ? { ...v, [key]: targetName } : v);
    const newAuditLogEntry = this._addAuditLog(`Merged ${categoryType} category "${sourceName}" into "${targetName}".`, user.name);
    return { newAuditLogEntry };
  }
  
  async deleteCategory(categoryType: 'class' | 'event', name: string, user: User): Promise<WriteResult> {
    await this._simulateDelay();
    if (!this._isAdmin(user)) throw new Error("Permission Denied: User is not an admin.");
    const key = categoryType === 'class' ? 'classLevel' : 'event';
    this._videos = this._videos.map(v => {
      if (v[key] === name) {
        const { [key]: _, ...rest } = v;
        return rest as DanceVideo;
      }
      return v;
    });
    const newAuditLogEntry = this._addAuditLog(`Deleted ${categoryType} category "${name}".`, user.name);
    return { newAuditLogEntry };
  }

  async approveUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
    await this._simulateDelay();
    if (!this._isAdmin(adminUser)) throw new Error("Permission Denied: User is not an admin.");
    let updatedUser: User | null = null;
    this._users = this._users.map(u => {
        if (u.id === userId) {
            updatedUser = { ...u, status: 'approved' };
            return updatedUser;
        }
        return u;
    });
    if (!updatedUser) throw new Error("User not found");
    const newAuditLogEntry = this._addAuditLog(`Approved user account for '${updatedUser.name}'.`, adminUser.name);
    return { updatedUser, newAuditLogEntry };
  }

  async rejectUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
    await this._simulateDelay();
    if (!this._isAdmin(adminUser)) throw new Error("Permission Denied: User is not an admin.");
    let updatedUser: User | null = null;
    this._users = this._users.map(u => {
        if (u.id === userId) {
            updatedUser = { ...u, status: 'rejected' };
            return updatedUser;
        }
        return u;
    });
    if (!updatedUser) throw new Error("User not found");
    const newAuditLogEntry = this._addAuditLog(`Rejected user account for '${updatedUser.name}'.`, adminUser.name);
    return { updatedUser, newAuditLogEntry };
  }

  async promoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
    await this._simulateDelay();
    if (!this._isAdmin(adminUser)) throw new Error("Permission Denied: User is not an admin.");
    let updatedUser: User | null = null;
    this._users = this._users.map(u => {
        if (u.id === userId) {
            updatedUser = { ...u, role: 'admin' };
            return updatedUser;
        }
        return u;
    });
    if (!updatedUser) throw new Error("User not found");
    const newAuditLogEntry = this._addAuditLog(`Promoted user '${updatedUser.name}' to admin.`, adminUser.name);
    return { updatedUser, newAuditLogEntry };
  }

  async demoteUser(userId: string, adminUser: User): Promise<WriteResult<{ updatedUser: User }>> {
    await this._simulateDelay();
    if (!this._isAdmin(adminUser)) throw new Error("Permission Denied: User is not an admin.");
    if (userId === adminUser.id) {
        throw new Error("An admin cannot demote themselves.");
    }
    let updatedUser: User | null = null;
    this._users = this._users.map(u => {
        if (u.id === userId) {
            updatedUser = { ...u, role: 'user' };
            return updatedUser;
        }
        return u;
    });
    if (!updatedUser) throw new Error("User not found");
    const newAuditLogEntry = this._addAuditLog(`Demoted admin '${updatedUser.name}' to user.`, adminUser.name);
    return { updatedUser, newAuditLogEntry };
  }

  async getTaxonomyData(): Promise<{
    danceTypes: { name: string; count: number }[];
    moves: { name: string; dance: string; count: number }[];
    classLevels: { name: string; count: number }[];
    events: { name: string; count: number }[];
  }> {
    await this._simulateDelay(50);

    const danceTypeCounts: { [key: string]: number } = {};
    this._videos.forEach(v => { danceTypeCounts[v.danceName] = (danceTypeCounts[v.danceName] || 0) + 1; });
    const danceTypes = Object.entries(danceTypeCounts).map(([name, count]) => ({ name, count })).sort((a,b) => a.name.localeCompare(b.name));

    const moveCounts: { [key: string]: number } = {};
    this._videos.forEach(v => {
      const uniqueMovesInVideo = [...new Set(v.moves.map(m => m.name))];
      uniqueMovesInVideo.forEach(moveName => { moveCounts[moveName] = (moveCounts[moveName] || 0) + 1; });
    });
    const allMoves = this._videos.flatMap(video => video.moves.map(move => ({ name: move.name, dance: video.danceName, count: moveCounts[move.name] || 0 })));
    const moves = Array.from(new Map(allMoves.map(m => [`${m.name.toLowerCase()}|${m.dance.toLowerCase()}`, m])).values());
    moves.sort((a, b) => a.name.localeCompare(b.name) || a.dance.localeCompare(b.dance));

    const classLevelCounts: { [key: string]: number } = {};
    this._videos.forEach(v => { if (v.classLevel) classLevelCounts[v.classLevel] = (classLevelCounts[v.classLevel] || 0) + 1; });
    const classLevels = Object.entries(classLevelCounts).map(([name, count]) => ({ name, count })).sort((a,b) => a.name.localeCompare(b.name));
    
    const eventCounts: { [key: string]: number } = {};
    this._videos.forEach(v => { if (v.event) eventCounts[v.event] = (eventCounts[v.event] || 0) + 1; });
    const events = Object.entries(eventCounts).map(([name, count]) => ({ name, count })).sort((a,b) => a.name.localeCompare(b.name));
    
    return { danceTypes, moves, classLevels, events };
  }
}