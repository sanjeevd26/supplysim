import { useLocation } from "wouter";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarHeader,
} from "@/components/ui/sidebar";
import { Home, TrendingUp, Package, Truck, BarChart3, Settings } from "lucide-react";
import logoImage from "@assets/stock_images/simple_supply_chain__a86edaa9.jpg";

const menuItems = [
  { title: "Dashboard", url: "/game", icon: Home },
  { title: "Forecast", url: "/game#forecast", icon: TrendingUp },
  { title: "Pricing", url: "/game#pricing", icon: Package },
  { title: "Distribution", url: "/game#distribution", icon: Truck },
  { title: "Analytics", url: "/game#analytics", icon: BarChart3 },
];

export default function AppSidebar() {
  const [location] = useLocation();

  return (
    <Sidebar>
      <SidebarHeader className="p-4 border-b">
        <div className="flex items-center gap-3">
          <img src={logoImage} alt="SupplySim AI Logo" className="w-10 h-10 rounded-md object-cover" data-testid="img-logo-sidebar" />
          <h2 className="text-lg font-bold">SupplySim AI</h2>
        </div>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Navigation</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              {menuItems.map((item) => (
                <SidebarMenuItem key={item.title}>
                  <SidebarMenuButton asChild isActive={location === item.url}>
                    <a href={item.url} data-testid={`nav-${item.title.toLowerCase()}`}>
                      <item.icon />
                      <span>{item.title}</span>
                    </a>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              ))}
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        <SidebarGroup>
          <SidebarGroupLabel>Settings</SidebarGroupLabel>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton asChild>
                  <a href="/settings" data-testid="nav-settings">
                    <Settings />
                    <span>Game Settings</span>
                  </a>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
    </Sidebar>
  );
}
