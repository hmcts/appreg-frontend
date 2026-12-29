import { HttpContextToken } from '@angular/common/http';

// The caller presents request failures locally. Authentication redirects still apply.
export const HANDLE_ERROR_LOCALLY = new HttpContextToken<boolean>(() => false);
