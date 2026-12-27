export type AppointmentStatus = 'confirmed' | 'pending' | 'cancelled' | 'completed' | 'no_show';

export interface PanelAppointment {
	name: string;
	detail: string;
	time: string;
	status?: AppointmentStatus;
	statusLabel?: string;
}
