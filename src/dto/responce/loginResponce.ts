export interface LoginResponce{
    user:{
        id: string;
        student_id: string;
        full_name?: string;
        email: string;
        role: string;
    };
}