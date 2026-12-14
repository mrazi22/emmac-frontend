export interface ApiResponse<T> {
    status?: boolean;
    success?: boolean;
    message: string;
    data: T;
}
