export const PORTAL_ORIGIN = 'https://mystudentportal.uc-bcf.edu.ph';

const PAGES = `${PORTAL_ORIGIN}/PARENTS_STUDENTS`;

export const PORTAL_HOME = `${PAGES}/parents_student_index.htm`;

export const CURRICULUM_SELECTION = `${PAGES}/ADMISSION%20MODULE%20PAGES/single%20file%20items/GENERAL%20LINKS/curriculum_page1.jsp`;

const page = (file: string) => `${PORTAL_ORIGIN}/*${file}*`;

export const MATCHES = {
  curriculum: [
    page('curriculum_page1.jsp'),
    page('curriculum_maintenance_viewall.jsp'),
    page('curriculum_viewall_print.jsp'),
  ],
  evaluation: [page('stud_cur_residency_eval.jsp')],
  menu: [page('parents_students_main_links.jsp')],
};

export const EVALUATION_LINK = 'a[href*="stud_cur_residency_eval.jsp" i]';
