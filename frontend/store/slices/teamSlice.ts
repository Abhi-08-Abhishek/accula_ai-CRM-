import { createSlice, createAsyncThunk, PayloadAction } from '@reduxjs/toolkit';
import { teamApi } from '@/lib/api-client';

export interface Employee {
    id: string;
    employeeId: string;
    name: string;
    email: string;
    phone?: string;
    role?: string;
    department?: string;
    isActive?: boolean;
    createdAt?: string;
    [key: string]: any;
}

export interface TeamMember {
    id: string;
    employeeId: string;
    teamId: string;
    role: string;
    employee?: Employee;
    team?: Team;
    [key: string]: any;
}

export interface TeamPermission {
    id?: string;
    teamId?: string;
    resource: string;
    action: string;
    description?: string;
    [key: string]: any;
}

export interface Team {
    id: string;
    name: string;
    description?: string;
    permissions?: TeamPermission[];
    members?: TeamMember[];
    createdAt?: string;
    [key: string]: any;
}

interface TeamState {
    teams: Team[];
    employees: Employee[];
    selectedTeam: Team | null;
    selectedEmployee: Employee | null;
    loading: boolean;
    error: string | null;
    lastFetched: number | null; // Cache timestamp
}

const initialState: TeamState = {
    teams: [],
    employees: [],
    selectedTeam: null,
    selectedEmployee: null,
    loading: false,
    error: null,
    lastFetched: null,
};


// === TEAM THUNKS ===
export const fetchTeams = createAsyncThunk(
    'team/fetchTeams',
    async (options: { force?: boolean } = {}, { getState, rejectWithValue }) => {
        try {
            const response = await teamApi.getTeams();
            return response.data?.data || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch teams');
        }
    }
);

export const createTeam = createAsyncThunk(
    'team/createTeam',
    async (data: Partial<Team>, { rejectWithValue }) => {
        try {
            const response = await teamApi.createTeam(data);
            // Backend returns: { success: true, message: "...", data: teamObject }
            return response.data?.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create team');
        }
    }
);

export const updateTeam = createAsyncThunk(
    'team/updateTeam',
    async ({ id, data }: { id: string; data: Partial<Team> }, { rejectWithValue }) => {
        try {
            const response = await teamApi.updateTeam(id, data);
            return response.data?.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update team');
        }
    }
);

export const deleteTeam = createAsyncThunk(
    'team/deleteTeam',
    async (id: string, { rejectWithValue }) => {
        try {
            await teamApi.deleteTeam(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete team');
        }
    }
);

export const updateTeamPermissions = createAsyncThunk(
    'team/updatePermissions',
    async ({ id, permissions }: { id: string; permissions: TeamPermission[] }, { rejectWithValue }) => {
        try {
            await teamApi.updateTeamPermissions(id, { permissions });
            return { id, permissions };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update permissions');
        }
    }
);


export const fetchTeamMembers = createAsyncThunk(
    'team/fetchMembers',
    async (teamId: string, { rejectWithValue }) => {
        try {
            const response = await teamApi.getTeamMembers(teamId);
            return { teamId, members: response.data?.data?.members || response.data?.members || [] };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch team members');
        }
    }
);

// === EMPLOYEE THUNKS ===
export const fetchEmployees = createAsyncThunk(
    'team/fetchEmployees',
    async (_, { rejectWithValue }) => {
        try {
            const response = await teamApi.getEmployees();
            return response.data?.data || response.data || [];
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to fetch employees');
        }
    }
);

export const createEmployee = createAsyncThunk(
    'team/createEmployee',
    async (data: Partial<Employee>, { rejectWithValue }) => {
        try {
            const response = await teamApi.createEmployee(data);
            return response.data?.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to create employee');
        }
    }
);

export const updateEmployee = createAsyncThunk(
    'team/updateEmployee',
    async ({ id, data }: { id: string; data: Partial<Employee> }, { rejectWithValue }) => {
        try {
            const response = await teamApi.updateEmployee(id, data);
            return response.data?.data || response.data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to update employee');
        }
    }
);

export const deleteEmployee = createAsyncThunk(
    'team/deleteEmployee',
    async (id: string, { rejectWithValue }) => {
        try {
            await teamApi.deleteEmployee(id);
            return id;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to delete employee');
        }
    }
);

export const addEmployeeToTeam = createAsyncThunk(
    'team/addMember',
    async (data: { teamId: string; employeeId: string; role?: string }, { rejectWithValue }) => {
        try {
            const response = await teamApi.addEmployeeToTeam(data);
            // Backend returns { success, message, data: TeamMember }
            // Include teamId in the returned member for reducer to use
            const member = response.data?.data || response.data;
            return { ...member, teamId: data.teamId, employeeId: data.employeeId };
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to add employee to team');
        }
    }
);

export const removeEmployeeFromTeam = createAsyncThunk(
    'team/removeMember',
    async (data: { teamId: string; employeeId: string }, { rejectWithValue }) => {
        try {
            await teamApi.removeEmployeeFromTeam(data);
            return data;
        } catch (error: any) {
            return rejectWithValue(error.response?.data?.message || 'Failed to remove employee from team');
        }
    }
);

const teamSlice = createSlice({
    name: 'team',
    initialState,
    reducers: {
        setSelectedTeam: (state, action: PayloadAction<Team | null>) => {
            state.selectedTeam = action.payload;
        },
        setSelectedEmployee: (state, action: PayloadAction<Employee | null>) => {
            state.selectedEmployee = action.payload;
        },
        clearError: (state) => {
            state.error = null;
        },
        // Reset cache for company switch (multi-tenant safety)
        resetCache: (state) => {
            state.teams = [];
            state.employees = [];
            state.selectedTeam = null;
            state.selectedEmployee = null;
            state.lastFetched = null;
            state.error = null;
        },
    },
    extraReducers: (builder) => {
        builder
            // Fetch teams
            .addCase(fetchTeams.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchTeams.fulfilled, (state, action) => {
                state.loading = false;
                state.teams = Array.isArray(action.payload) ? action.payload : [];
                state.lastFetched = Date.now();
            })
            .addCase(fetchTeams.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create team
            .addCase(createTeam.fulfilled, (state, action) => {
                if (action.payload) {
                    state.teams = [...state.teams, action.payload];
                }
            })
            // Update team
            .addCase(updateTeam.fulfilled, (state, action) => {
                if (action.payload) {
                    const index = state.teams.findIndex((t) => t.id === action.payload.id);
                    if (index !== -1) {
                        state.teams[index] = action.payload;
                    }
                    if (state.selectedTeam?.id === action.payload.id) {
                        state.selectedTeam = action.payload;
                    }
                }
            })
            // Delete team
            .addCase(deleteTeam.fulfilled, (state, action) => {
                state.teams = state.teams.filter((t) => t.id !== action.payload);
                if (state.selectedTeam?.id === action.payload) {
                    state.selectedTeam = null;
                }
            })
            // Update permissions
            .addCase(updateTeamPermissions.fulfilled, (state, action) => {
                const { id, permissions } = action.payload;
                const index = state.teams.findIndex((t) => t.id === id);
                if (index !== -1) {
                    state.teams[index].permissions = permissions;
                }
                if (state.selectedTeam?.id === id) {
                    state.selectedTeam.permissions = permissions;
                }
            })
            // Add member
            .addCase(addEmployeeToTeam.fulfilled, (state, action) => {
                const newMember = action.payload;
                if (newMember) {
                    const teamIndex = state.teams.findIndex((t) => t.id === newMember.teamId);
                    if (teamIndex !== -1) {
                        const team = state.teams[teamIndex];
                        if (team.members) {
                            team.members.push(newMember);
                        }
                    }
                    if (state.selectedTeam?.id === newMember.teamId && state.selectedTeam) {
                        state.selectedTeam.members = state.selectedTeam.members ? [...state.selectedTeam.members, newMember] : [newMember];
                    }
                }
            })
            // Remove member
            .addCase(removeEmployeeFromTeam.fulfilled, (state, action) => {
                const { teamId, employeeId } = action.payload;
                const teamIndex = state.teams.findIndex((t) => t.id === teamId);
                if (teamIndex !== -1) {
                    const team = state.teams[teamIndex];
                    if (team.members) {
                        team.members = team.members.filter(m => m.employeeId !== employeeId);
                    }
                }
                if (state.selectedTeam?.id === teamId && state.selectedTeam) {
                    if (state.selectedTeam.members) {
                        state.selectedTeam.members = state.selectedTeam.members.filter(m => m.employeeId !== employeeId);
                    }
                }
            })
            // Fetch team members
            .addCase(fetchTeamMembers.fulfilled, (state, action) => {
                const { teamId, members } = action.payload;
                const teamIndex = state.teams.findIndex((t) => t.id === teamId);
                if (teamIndex !== -1) {
                    state.teams[teamIndex].members = members;
                }
            })
            // Fetch employees
            .addCase(fetchEmployees.pending, (state) => {
                state.loading = true;
                state.error = null;
            })
            .addCase(fetchEmployees.fulfilled, (state, action) => {
                state.loading = false;
                state.employees = Array.isArray(action.payload) ? action.payload : [];
            })
            .addCase(fetchEmployees.rejected, (state, action) => {
                state.loading = false;
                state.error = action.payload as string;
            })
            // Create employee
            .addCase(createEmployee.fulfilled, (state, action) => {
                if (action.payload) {
                    state.employees = [...state.employees, action.payload];
                }
            })
            // Update employee
            .addCase(updateEmployee.fulfilled, (state, action) => {
                if (action.payload) {
                    const index = state.employees.findIndex((e) => e.id === action.payload.id);
                    if (index !== -1) {
                        state.employees[index] = action.payload;
                    }
                    if (state.selectedEmployee?.id === action.payload.id) {
                        state.selectedEmployee = action.payload;
                    }
                }
            })
            // Delete employee
            .addCase(deleteEmployee.fulfilled, (state, action) => {
                state.employees = state.employees.filter((e) => e.id !== action.payload);
                if (state.selectedEmployee?.id === action.payload) {
                    state.selectedEmployee = null;
                }
            });
    },
});

export const { setSelectedTeam, setSelectedEmployee, clearError, resetCache } = teamSlice.actions;
export default teamSlice.reducer;
