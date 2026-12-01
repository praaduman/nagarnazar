export type LatLng = [number, number];
export type Role = "student" | "admin";

export type CategoryId =
  | "pothole"
  | "streetlight"
  | "waste"
  | "property"
  | "safety"
  | "environment";

export type Status = "open" | "in_progress" | "resolved";
export type Vote = "exists" | "fixed";
export type Impact = "minor" | "moderate" | "severe";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
}