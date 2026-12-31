/* ========== STARTING PROGRAMMES ========== */
// Format: "# Section" then "Exercise | sets | reps". slots = the 3 on the home screen.
const DEF = {
  progs: [
    {
      id: "a",
      name: "Strength",
      desc: "Heavy lower and upper body work to build muscle and get stronger.",
      body: `# Legs - warm up
Air squats | 3 | 15
Butterfly sit ups | 3 | 15
# Legs - strength
Barbell back squats | 3 | 10
Bulgarian split squats (each leg) | 3 | 10
Single leg RDLs | 3 | 10
Sandbag lunges | 3 | 40m`,
    },
    {
      id: "b",
      name: "Upper body",
      desc: "Supersets for back, chest and shoulders.",
      body: `# Warm up
Pull ups | 4 | 8
Push ups | 4 | 15
Lunges (each leg) | 4 | 8
# Superset 1
Cable rows | 3 | 12
Dumbbell bench press | 3 | 15
# Superset 2
Lateral raises | 3 | 12
Face pulls | 3 | 10`,
    },
    {
      id: "c",
      name: "Hybrid",
      desc: "Running and conditioning for all-round fitness.",
      body: `# Warm up
Row | 1 | 500m
# Circuit
Run | 4 | 400m
Kettlebell swings | 4 | 20
Wall balls | 4 | 15
Burpees | 4 | 10`,
    },
  ],
  slots: ["a", "b", "c"],
  logs: {},
  active: null,
};
