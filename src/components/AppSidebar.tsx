import { useAuth } from "@/contexts/AuthContext";
import { useLocation } from "react-router-dom";
import {
  LayoutDashboard, Users, ClipboardList, BarChart3, Settings, BookOpen,
  UserCheck, FileText, Megaphone, GraduationCap, Calendar, Award
} from "lucide-react";
import { NavLink } from "@/components/NavLink";
import {
  Sidebar, SidebarContent, SidebarGroup, SidebarGroupContent,
  SidebarGroupLabel, SidebarMenu, SidebarMenuButton, SidebarMenuItem,
} from "@/components/ui/sidebar";

const adminNav = [
  { title: "Dashboard", url: "/admin", icon: LayoutDashboard },
  { title: "User Management", url: "/admin/users", icon: Users },
  { title: "Attendance Reports", url: "/admin/attendance", icon: ClipboardList },
  { title: "Analytics", url: "/admin/analytics", icon: BarChart3 },
];

const teacherNav = [
  { title: "Dashboard", url: "/teacher", icon: LayoutDashboard },
  { title: "My Subjects", url: "/teacher/subjects", icon: BookOpen },
  { title: "Mark Attendance", url: "/teacher/attendance", icon: UserCheck },
  { title: "Enter Marks", url: "/teacher/marks", icon: FileText },
  { title: "Announcements", url: "/teacher/announcements", icon: Megaphone },
];

const studentNav = [
  { title: "Dashboard", url: "/student", icon: LayoutDashboard },
  { title: "My Attendance", url: "/student/attendance", icon: Calendar },
  { title: "My Marks", url: "/student/marks", icon: Award },
  { title: "Announcements", url: "/student/announcements", icon: Megaphone },
];

const AppSidebar = () => {
  const { user } = useAuth();
  const location = useLocation();

  const navItems = user?.role === "admin" ? adminNav : user?.role === "teacher" ? teacherNav : studentNav;

  return (
    <Sidebar className="border-r-0">
      <div className="p-4 border-b border-sidebar-border">
        <div className="flex items-center gap-2">
          <GraduationCap className="h-7 w-7 text-sidebar-primary" />
          <div>
            <h2 className="font-bold text-sm text-sidebar-foreground">KPT Portal</h2>
            <p className="text-[10px] text-sidebar-muted">Academic Management</p>
          </div>
        </div>
      </div>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel className="text-sidebar-muted text-[10px] uppercase tracking-wider">
            Navigation
          </SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {navItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild>
                    <NavLink
                      to={item.url}
                      end={item.url === `/${user?.role}`}
                      className="hover:bg-sidebar-accent/50"
                      activeClassName="bg-sidebar-accent text-sidebar-primary font-medium"
                    >
                      <item.icon className="mr-2 h-4 w-4" />
                      <span>{item.title}</span>
                    </NavLink>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
};

export default AppSidebar;
