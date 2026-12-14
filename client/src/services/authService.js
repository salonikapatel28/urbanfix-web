import api from "./api";

export const registerUser = async ({ name, email, password, confirmPassword }) => {
    const { data } = await api.post("/auth/register", { name, email, password, confirmPassword });
    if (data.token) localStorage.setItem("token", data.token);
    if (data.user) localStorage.setItem("user", JSON.stringify(data.user));
    return data;
};

export const loginUser = async ({ email, password }) => {
    const { data } = await api.post("/auth/login", { email, password });
    if (data.token) localStorage.setItem("token", data.token);
    if (data.user) localStorage.setItem("user", JSON.stringify(data.user));
    return data;
};

export const logoutUser = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("user");
};

export const getToken = () => localStorage.getItem("token");

export const getUser = () => {
    const u = localStorage.getItem("user");
    return u ? JSON.parse(u) : null;
};

export const updateEmailPreferences = async (preferences) => api.patch("/auth/preferences", preferences);

export const isAuthenticated = () => !!getToken();
