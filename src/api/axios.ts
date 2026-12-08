import axios from "axios";
import { pollsApiBaseUrl } from "@/app/config/config";

export const axiosPollsInstance = axios.create({
	baseURL: pollsApiBaseUrl(),
	headers: {
		"Content-Type": "application/json",
	},
	withCredentials: true,
});
