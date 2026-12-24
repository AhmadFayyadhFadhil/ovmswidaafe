import { apiClient } from "@/services/api/api";

export interface RoleMatrixAction {
  key: string;
  label: string;
}

export interface RoleMatrixSubmodule {
  key: string;
  label: string;
  description: string;
  actions: Record<string, string>; // actionKey -> permissionName
}

export interface RoleMatrixModule {
  key: string;
  label: string;
  description: string;
  icon: string;
  submodules: RoleMatrixSubmodule[];
}

export interface RoleMatrixItem {
  id: number;
  name: string;
  label: string;
  description: string;
  icon: string;
  users_count: number;
  is_locked: boolean;
  permissions: string[];
}

export interface RoleMatrixResponse {
  roles: RoleMatrixItem[];
  actions: RoleMatrixAction[];
  modules: RoleMatrixModule[];
}

export interface UserPermissionsResponse {
  user: {
    id: number;
    nik?: string;
    name: string;
    email: string;
    department_name?: string | null;
    roles: string[];
    is_admin: boolean;
  };
  role_permissions: string[];
  direct_permissions: string[];
  effective_permissions: string[];
  actions: RoleMatrixAction[];
  modules: RoleMatrixModule[];
}

export const roleService = {
  getMatrix: async (): Promise<{ data: RoleMatrixResponse }> => {
    const res = await apiClient.get("/roles/matrix");
    return res.data;
  },

  updateRolePermissions: async (roleId: number, permissions: string[]) => {
    const res = await apiClient.put(`/roles/${roleId}/permissions`, { permissions });
    return res.data;
  },

  getUserPermissions: async (userId: number | string): Promise<{ data: UserPermissionsResponse }> => {
    const res = await apiClient.get(`/users/${userId}/permissions`);
    return res.data;
  },

  updateUserPermissions: async (userId: number | string, permissions: string[]) => {
    const res = await apiClient.put(`/users/${userId}/permissions`, { permissions });
    return res.data;
  },
};
