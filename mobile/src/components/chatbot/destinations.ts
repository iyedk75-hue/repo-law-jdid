/** Map a logical chatbot destination to an expo-router route. */
export function resolveDest(dest: string, isAdmin: boolean): string {
  if (isAdmin) {
    const map: Record<string, string> = {
      dashboard: "/(admin)/(tabs)/dashboard",
      candidates: "/(admin)/(tabs)/candidates",
      candidatesCreate: "/(admin)/candidates/new",
      exams: "/(admin)/(tabs)/exams",
      examsCreate: "/(admin)/exams/new",
      planning: "/(admin)/(tabs)/planning",
      profile: "/(admin)/(tabs)/profile",
    };
    return map[dest] || "/(admin)/(tabs)/dashboard";
  }
  const map: Record<string, string> = {
    dashboard: "/(candidate)/(tabs)/dashboard",
    quiz: "/(candidate)/(tabs)/quiz",
    quizHistory: "/(candidate)/quiz-history",
    courses: "/(candidate)/(tabs)/courses",
    profile: "/(candidate)/(tabs)/profile",
  };
  return map[dest] || "/(candidate)/(tabs)/dashboard";
}
