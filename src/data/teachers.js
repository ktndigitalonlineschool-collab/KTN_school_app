// Teacher directory. Photos are imported from ./assets/teachers via Vite glob.
const photoModules = import.meta.glob("../assets/teachers/*.jpg", { eager: true, import: "default" });
const photos = {};
for (const path in photoModules) {
  const key = path.split("/").pop().replace(".jpg", ""); // t0, t1, ...
  photos[key] = photoModules[path];
}

const META = [
  { "name": "Tejaswi Betha", "role": "Grade 1 · English", "joined": "2021", "key": "t0" },
  { "name": "Sasikala Chinnaswamy", "role": "Grade 1 · Maths", "joined": "2024", "key": "t1" },
  { "name": "Krishna Sai Sree", "role": "Grade 2 · English", "joined": "2024", "key": "t2" },
  { "name": "Susmita Dasgupta", "role": "Grade 2 · EVS", "joined": "2020", "key": "t3" },
  { "name": "Karpagam Veerappan", "role": "Grade 2 Maths · Grade 4 EVS", "joined": "2023", "key": "t4" },
  { "name": "Saraswathi Sivamani", "role": "Grade 3 · English", "joined": "2019", "key": "t5" },
  { "name": "Vemula Koteswararao", "role": "Grade 3 · EVS", "joined": "2019", "key": "t6" },
  { "name": "Nivedha Kulothungan", "role": "Grade 3 · Maths", "joined": "2026", "key": "t28" },
  { "name": "Dr. S. Ramya", "role": "Grade 4 · English", "joined": "2023", "key": "t8" },
  { "name": "Yashi Srivastava", "role": "Grade 4 Maths · General Knowledge", "joined": "2025", "key": "t9" },
  { "name": "Divyanshi Mishra", "role": "Grade 5 & 6 · English", "joined": "2021", "key": "t10" },
  { "name": "Yuthika Tejas Patel", "role": "Grade 5 · Maths", "joined": "2020", "key": "t11" },
  { "name": "Sunitha Srinath", "role": "Grade 5 EVS · Grade 7 English", "joined": "2021", "key": "t12" },
  { "name": "KhilKhil Ghosal", "role": "Grade 6 & 7 · Maths", "joined": "2026", "key": "t29" },
  { "name": "Prajwala Devarapalli", "role": "Grade 6 · Science", "joined": "2024", "key": "t14" },
  { "name": "Neetu Saini", "role": "Grade 7 · Science", "joined": "2022", "key": "t15" },
  { "name": "B. Susithra", "role": "Grade 7 · Social Science", "joined": "2025", "key": "t16" },
  { "name": "Sneha Kumari", "role": "Hindi · Basic Level", "joined": "2019", "key": "t18" },
  { "name": "Asha S. Vishwakarma", "role": "Hindi · Level 1–3", "joined": "2021", "key": "t21" },
  { "name": "Shrabani Paul", "role": "Kathak & Semi-Classical Dance", "joined": "2020", "key": "t19" },
  { "name": "Shweta Siddeshwar", "role": "Music · Kannada", "joined": "2024", "key": "t26" },
  { "name": "Anbu", "role": "Tamil · Level 1", "joined": "2026", "key": "t30" },
  { "name": "Keerthika Devi G", "role": "Tamil · Level 2", "joined": "2023", "key": "t23" },
  { "name": "Latha Ravichandran", "role": "Tamil · Level 3", "joined": "2026", "key": "t33" },
  { "name": "Kavitha Sakthivel", "role": "Tamil · Level 4", "joined": "2026", "key": "t32" },
  { "name": "Tejaswini Yarram", "role": "Korean · Level 1", "joined": "2026", "key": "t31" },
  { "name": "Polineni Sravanthi", "role": "Telugu · Level 1 & 4", "joined": "2020", "key": "t24" },
  { "name": "Sravanthi Reddy", "role": "Telugu · Level 2", "joined": "2026", "key": "t34" },
  { "name": "Prathyusha Mikkili", "role": "Telugu · Level 3", "joined": "2023", "key": "t25" },
  { "name": "Shalini Gupta", "role": "Drawing", "joined": "2020", "key": "t27" },
  { "name": "Anshul Manchanda", "role": "Computer", "joined": "2026", "key": "t35" },
];
export const TEACHERS = META.map((t) => ({ ...t, photo: photos[t.key] }));
