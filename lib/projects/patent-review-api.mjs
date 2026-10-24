import {createLamReviewApi} from './lam-review-api.mjs';
import {PATENT_CASE} from './patent-snapshot.mjs';
export const createPatentReviewApi=deps=>createLamReviewApi({...deps,items:deps.items??PATENT_CASE.timeline,moduleId:'patent',basePath:'/api/patent-schedule'});
