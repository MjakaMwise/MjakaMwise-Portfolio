"use client";
import { useState } from "react";
import {
  MobileNav,
  MobileNavHeader,
  MobileNavMenu,
  MobileNavToggle,
  NavBody,
  NavItems,
  Navbar,
  NavbarLogo,
} from "@/components/ui/resizable-navbar";
import { site } from "@/lib/site";

const navItems = [
  { name: "Work", link: "#work" },
  { name: "About", link: "#about" },
  { name: "Contact", link: "#contact" },
];

export function NavBar() {
  const [isOpen, setIsOpen] = useState(false);
  const close = () => setIsOpen(false);

  return (
    <Navbar>
      <NavBody>
        <NavbarLogo>{site.handle}</NavbarLogo>
        <NavItems items={navItems} />
      </NavBody>
      <MobileNav>
        <MobileNavHeader>
          <NavbarLogo>{site.handle}</NavbarLogo>
          <MobileNavToggle isOpen={isOpen} onClick={() => setIsOpen(!isOpen)} />
        </MobileNavHeader>
        <MobileNavMenu isOpen={isOpen} onClose={close}>
          {navItems.map((item) => (
            <a key={item.link} href={item.link} onClick={close} className="display-sm block w-full py-2 text-3xl">
              {item.name}
            </a>
          ))}
        </MobileNavMenu>
      </MobileNav>
    </Navbar>
  );
}
