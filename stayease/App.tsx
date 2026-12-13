
import React, { useEffect, useMemo, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet,
  StatusBar, Image, Alert
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";
import { API_URL, socket } from "./src/shared/api/client";
import { AdminScreen as AdminFeatureScreen } from "./src/features/admin/AdminScreen";
import { GuestScreen as GuestFeatureScreen } from "./src/features/guest/GuestScreen";
import { AppShell } from "./src/shell/AppShell";

const C = {
  bg:"#F6F8F6", white:"#FFFFFF", green:"#246B45", green2:"#39865C",
  greenLight:"#E8F3EB", gold:"#C49A45", goldDark:"#967025",
  goldLight:"#F8F1E3", text:"#25352B", muted:"#68776D", border:"#E0E8E1",
  red:"#C84343", redLight:"#FCEAEA", blue:"#477EBA", blueLight:"#EAF1FA",
  orange:"#D98432", orangeLight:"#FBF0E5"
};

type Room = {
  room: string;
  type: string;
  status: "Ready" | "Occupied" | "Cleaning";
  guest: string;
  priority: number;
};

type Request = {
  id:number;
  room:string;
  service:string;
  status:"Pending"|"In Progress"|"Completed";
  time:string;
};

type Guest = { name:string; room:string; booking:string };

type MaintenanceTask = {
  id:number;
  room:string;
  issue:string;
  status:"Pending"|"In Progress"|"Completed";
};

type Booking = {
  id:number;
  booking_reference:string;
  guest_name:string;
  room_number:string;
  check_in:string;
  check_out:string;
  status:string;
};

const initialRooms: Room[] = [
  {room:"101",type:"Standard Room",status:"Ready",guest:"",priority:0},
  {room:"102",type:"Standard Room",status:"Occupied",guest:"Rahul",priority:0},
  {room:"103",type:"Deluxe Room",status:"Cleaning",guest:"",priority:1},
  {room:"104",type:"Deluxe Room",status:"Ready",guest:"",priority:0},
  {room:"105",type:"Premium Room",status:"Ready",guest:"",priority:0},
  {room:"106",type:"Standard Room",status:"Occupied",guest:"Priya",priority:0},
  {room:"204",type:"Deluxe Suite",status:"Cleaning",guest:"",priority:2},
  {room:"205",type:"Premium Room",status:"Ready",guest:"",priority:0},
  {room:"210",type:"Standard Room",status:"Cleaning",guest:"",priority:1},
  {room:"302",type:"Executive Suite",status:"Occupied",guest:"Arun",priority:0}
];

const statusColor=(s:string)=>
  s==="Ready"||s==="Completed"?C.green:
  s==="Occupied"?C.blue:
  s==="In Progress"?C.goldDark:
  s==="Cleaning"||s==="Pending"?C.orange:C.muted;

const statusBg=(s:string)=>
  s==="Ready"||s==="Completed"?C.greenLight:
  s==="Occupied"?C.blueLight:
  s==="In Progress"?C.goldLight:
  s==="Cleaning"||s==="Pending"?C.orangeLight:C.bg;

const Badge=({status}:{status:string})=>
  <View style={[st.badge,{backgroundColor:statusBg(status)}]}>
    <Text style={[st.badgeText,{color:statusColor(status)}]}>{status}</Text>
  </View>;

const Btn=({
  title,onPress,secondary=false
}:{
  title:string;
  onPress:()=>void;
  secondary?:boolean
})=>
  <TouchableOpacity
    style={[st.btn,secondary&&st.btnSecondary]}
    onPress={onPress}
  >
    <Text style={[st.btnText,secondary&&{color:C.goldDark}]}>{title}</Text>
  </TouchableOpacity>;

const Field=({
  label,value,onChangeText,placeholder,numeric=false
}:{
  label:string;
  value:string;
  onChangeText:(v:string)=>void;
  placeholder:string;
  numeric?:boolean
})=>
  <View style={st.field}>
    <Text style={st.label}>{label}</Text>
    <TextInput
      style={st.input}
      placeholder={placeholder}
      placeholderTextColor={C.muted}
      value={value}
      onChangeText={onChangeText}
      keyboardType={numeric?"numeric":"default"}
    />
  </View>;

const Title=({children}:{children:string})=>
  <Text style={st.title}>{children}</Text>;

const Section=({children}:{children:string})=>
  <Text style={st.section}>{children}</Text>;

const Panel=({children}:{children:React.ReactNode})=>
  <View style={st.panel}>{children}</View>;

declare const process: { env: Record<string, string | undefined> };
const MFE = process.env.EXPO_PUBLIC_MFE as "admin" | "guest" | undefined;

export default function App() {
  const [portal,setPortalState] = useState<"home"|"admin"|"guest">(MFE ?? "home");
  const setPortal: typeof setPortalState = MFE ? () => {} : setPortalState;
  const [portalLoaded, setPortalLoaded] = useState(false);

  // Restore the last selected portal after app refresh.
  useEffect(() => {
    const loadPortal = async () => {
      try {
        const savedPortal = await AsyncStorage.getItem("stayease_selected_portal");
        if (savedPortal === "home" || savedPortal === "admin" || savedPortal === "guest") {
          setPortal(savedPortal);
        }
      } catch (error) {
        console.error("Could not restore portal:", error);
      } finally {
        setPortalLoaded(true);
      }
    };

    loadPortal();
  }, []);

  // Save portal changes for the next app launch or refresh.
  useEffect(() => {
    if (!portalLoaded) return;

    AsyncStorage.setItem("stayease_selected_portal", portal).catch(error => {
      console.error("Could not save portal:", error);
    });
  }, [portal, portalLoaded]);
  const [tab,setTab] = useState("Dashboard");

  const [rooms,setRooms] = useState<Room[]>(initialRooms);
  const [bookings,setBookings] = useState<Booking[]>([]);
  useEffect(() => {
  const refreshBookings = async () => {
    try {
      const response = await fetch(`${API_URL}/bookings`);
      const result = await response.json();

      if (response.ok && Array.isArray(result.data)) {
  const data = await fetchBookingsFromServer();
  setBookings(data);
}
    } catch (error) {
      console.error("Live booking refresh failed:", error);
    }
  };

  const refreshRooms = async () => {
    try {
      const response = await fetch(`${API_URL}/rooms`);
      const result = await response.json();

      if (response.ok && Array.isArray(result.data)) {
  const data = await fetchRoomsFromServer();
  setRooms(data);
}
    } catch (error) {
      console.error("Live room refresh failed:", error);
    }
  };

  socket.on("booking:created", refreshBookings);
  socket.on("room:updated", refreshRooms);

  return () => {
    socket.off("booking:created", refreshBookings);
    socket.off("room:updated", refreshRooms);
  };
}, []);
  const todayDate = new Date();
  const todayISO =
    `${todayDate.getFullYear()}-${String(todayDate.getMonth()+1).padStart(2,"0")}-${String(todayDate.getDate()).padStart(2,"0")}`;

  const tomorrowDate = new Date(todayDate);
  tomorrowDate.setDate(tomorrowDate.getDate()+1);

  const tomorrowISO =
    `${tomorrowDate.getFullYear()}-${String(tomorrowDate.getMonth()+1).padStart(2,"0")}-${String(tomorrowDate.getDate()).padStart(2,"0")}`;

  const [adminCheckIn,setAdminCheckIn] = useState(todayISO);
  const [adminCheckOut,setAdminCheckOut] = useState(tomorrowISO);

  const [requests,setRequests] = useState<Request[]>([
    {id:1,room:"102",service:"Water",status:"Pending",time:"10:15 AM"},
    {id:2,room:"106",service:"Food",status:"In Progress",time:"10:30 AM"},
    {id:3,room:"302",service:"Towels",status:"Completed",time:"10:45 AM"}
  ]);

  const [guests,setGuests] = useState<Guest[]>([]);
  const [maintenance,setMaintenance] = useState<MaintenanceTask[]>([]);
  const [checkedInBookings,setCheckedInBookings] = useState<string[]>([]);
  const [loaded,setLoaded] = useState(false);

  const [filter,setFilter] = useState("All");
  const [search,setSearch] = useState("");

  const [adminName,setAdminName] = useState("");
  const [adminRoom,setAdminRoom] = useState("");
  const [adminBooking,setAdminBooking] = useState("");
  const [adminMessage,setAdminMessage] = useState("");

  const [serviceRoom,setServiceRoom] = useState("");
  const [serviceType,setServiceType] = useState("Food");
  const [serviceMessage,setServiceMessage] = useState("");

  const [maintenanceRoom,setMaintenanceRoom] = useState("");
  const [maintenanceIssue,setMaintenanceIssue] = useState("");
  const [maintenanceMessage,setMaintenanceMessage] = useState("");

  const [nextRequestId,setNextRequestId] = useState(4);
  const [nextMaintenanceId,setNextMaintenanceId] = useState(1);

  const [bookingId,setBookingId] = useState("");
  const [inputName,setInputName] = useState("");
  const [foundName,setFoundName] = useState("");
  const [foundRoom,setFoundRoom] = useState("");
  const [guestMessage,setGuestMessage] = useState("");
  const [checkedIn,setCheckedIn] = useState(false);
  const [keyActive,setKeyActive] = useState(false);

  const [idType,setIdType] = useState("Passport");
  const [idNumber,setIdNumber] = useState("");
  const [idImage,setIdImage] = useState<string|null>(null);

  const [guestService,setGuestService] = useState("Towels");
  const [guestServiceMessage,setGuestServiceMessage] = useState("");
const
   fetchRoomsFromServer = async (): Promise<Room[]> => {
    const response = await fetch(`${API_URL}/rooms`);
    if (!response.ok) throw new Error("Unable to fetch rooms");

    const result = await response.json();
    if (!result.success) throw new Error("Room data could not be loaded");

    return result.data.map((r:any)=>({
      ...r,
      room:String(r.room ?? r.room_number),
      guest:r.guest ?? r.guest_name ?? ""
    }));
  };

  const fetchBookingsFromServer = async (): Promise<Booking[]> => {
    const response = await fetch(`${API_URL}/bookings`);
    if (!response.ok) throw new Error("Unable to fetch bookings");

    const result = await response.json();
    if (!result.success) throw new Error("Booking data could not be loaded");

    return result.data.map((b:any)=>({
      ...b,
      room_number:String(b.room_number),
      check_in:String(b.check_in).slice(0,10),
      check_out:String(b.check_out).slice(0,10)
    }));
  };

  const refreshBookings = async () => {
    try {
      const data=await fetchBookingsFromServer();
      setBookings(data);
      setAdminMessage("Reservations refreshed successfully.");
    } catch(e) {
      console.warn("Booking refresh failed",e);
      setAdminMessage("Could not refresh reservations. Check your server connection.");
    }
  };

  useEffect(() => {
    (async () => {
      try {
        const [r,q,g,m] = await Promise.all([
          AsyncStorage.getItem("stayease_rooms"),
          AsyncStorage.getItem("stayease_requests"),
          AsyncStorage.getItem("stayease_guests"),
          AsyncStorage.getItem("stayease_maintenance")
        ]);

        try {
          setRooms(await fetchRoomsFromServer());
        } catch(serverError) {
          console.warn("Room backend unavailable; using local data",serverError);
          if(r) setRooms(JSON.parse(r));
        }

        try {
          setBookings(await fetchBookingsFromServer());
        } catch(bookingError) {
          console.warn("Booking load failed",bookingError);
        }

        if(q) {
          const parsed:Request[]=JSON.parse(q);
          setRequests(parsed);
          setNextRequestId(Math.max(0,...parsed.map(x=>x.id))+1);
        }

        if(g) setGuests(JSON.parse(g));

        if(m) {
          const parsed:MaintenanceTask[]=JSON.parse(m);
          setMaintenance(parsed);
          setNextMaintenanceId(Math.max(0,...parsed.map(x=>x.id))+1);
        }
      } catch(e) {
        console.warn("Local data load failed",e);
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  useEffect(()=>{
    if(loaded) AsyncStorage.setItem("stayease_rooms",JSON.stringify(rooms)).catch(console.warn);
  },[rooms,loaded]);

  useEffect(()=>{
    if(loaded) AsyncStorage.setItem("stayease_requests",JSON.stringify(requests)).catch(console.warn);
  },[requests,loaded]);

  useEffect(()=>{
    if(loaded) AsyncStorage.setItem("stayease_guests",JSON.stringify(guests)).catch(console.warn);
  },[guests,loaded]);

  useEffect(()=>{
    if(loaded) AsyncStorage.setItem("stayease_maintenance",JSON.stringify(maintenance)).catch(console.warn);
  },[maintenance,loaded]);

  const ready=rooms.filter(x=>x.status==="Ready").length;
  const occupied=rooms.filter(x=>x.status==="Occupied").length;
  const cleaning=rooms.filter(x=>x.status==="Cleaning").length;
  const pending=requests.filter(x=>x.status!=="Completed").length;

  const priorityRooms=bookings
    .filter(b=>
      b.check_in===todayISO &&
      b.status==="Confirmed" &&
      !checkedInBookings.includes(b.booking_reference)
    )
    .map(b=>b.room_number);

  const cleaningList=rooms
    .filter(r=>r.status==="Cleaning")
    .sort((a,b)=>
      (priorityRooms.includes(b.room)?1:0)-
      (priorityRooms.includes(a.room)?1:0)
    );

  const filteredRooms=useMemo(()=>rooms.filter(r=>{
    const f=filter==="All"||
      (filter==="Available"&&r.status==="Ready")||
      r.status===filter;
    const q=search.toLowerCase().trim();
    return f&&(r.room.includes(q)||r.type.toLowerCase().includes(q));
  }),[rooms,filter,search]);

  // FIXED: Proper updateRoom function and complete catch block.
  const updateRoom = async (
    room:string,
    status:Room["status"],
    guest?:string
  ):Promise<boolean>=>{
    try {
      const response=await fetch(`${API_URL}/rooms/${room}/status`,{
        method:"PATCH",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({status,guest})
      });

      const result=await response.json();

      if(!response.ok||!result.success)
        throw new Error(result.message||"Room update failed");

      setRooms(prev=>prev.map(r=>r.room===room?{
        ...r,
        ...result.data,
        room:String(result.data.room ?? result.data.room_number ?? room),
        guest:guest!==undefined?guest:status==="Ready"?"":r.guest
      }:r));

      return true;
    } catch(error) {
      console.error("Room update failed:",error);
      Alert.alert(
        "Room Update Failed",
        error instanceof Error ? error.message : String(error)
      );
      return false;
    }
  };

  const updateRequest=(id:number,status:Request["status"]) =>
    setRequests(p=>p.map(r=>r.id===id?{...r,status}:r));

  const goAdmin=(screen:string)=>{
    setPortal("admin");
    setTab(screen);
    setFilter("All");
    setSearch("");
  };

  const pickDocument=async()=>{
    try {
      const permission=await ImagePicker.requestMediaLibraryPermissionsAsync();
      if(!permission.granted) {
        Alert.alert("Permission needed","Allow photo library access to choose your document.");
        return;
      }

      const result=await ImagePicker.launchImageLibraryAsync({
        mediaTypes:["images"],
        allowsEditing:true,
        quality:.6
      });

      if(!result.canceled&&result.assets[0]) setIdImage(result.assets[0].uri);
    } catch(error) {
      console.error("Document picker failed",error);
      Alert.alert("Unable to select image","Please try again.");
    }
  };

  // FIXED: Complete reservation function with valid braces and error handling.
  const createReservation=async()=>{
    setAdminMessage("");
    setAdminBooking("");

    const guestName=adminName.trim();
    const roomNumber=adminRoom.trim();

    if(!guestName||!roomNumber||!adminCheckIn||!adminCheckOut) {
      setAdminMessage("Please complete all fields.");
      return;
    }

    if(adminCheckOut<=adminCheckIn) {
      setAdminMessage("Check-out date must be after check-in date.");
      return;
    }

    if(!rooms.some(r=>r.room===roomNumber)) {
      setAdminMessage("Room number does not exist.");
      return;
    }

    try {
      const response=await fetch(`${API_URL}/bookings`,{
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({
          guestName,
          roomNumber,
          checkIn:adminCheckIn,
          checkOut:adminCheckOut
        })
      });

      const result=await response.json();

      if(!response.ok||!result.success) {
        setAdminMessage(result.message||"Reservation could not be created.");
        return;
      }

      const b:Booking={
        ...result.data,
        room_number:String(result.data.room_number),
        check_in:String(result.data.check_in).slice(0,10),
        check_out:String(result.data.check_out).slice(0,10)
      };

      setBookings(prev=>[b,...prev]);
      setAdminBooking(b.booking_reference);
      setAdminMessage(`Reservation created successfully. Reference: ${b.booking_reference}`);

      setAdminName("");
      setAdminRoom("");
      setAdminCheckIn(todayISO);
      setAdminCheckOut(tomorrowISO);
    } catch(error) {
      console.error("Reservation creation failed:",error);
      setAdminMessage(
        error instanceof Error
          ? `Connection error: ${error.message}`
          : "Could not connect to booking server. Please try again."
      );
    }
  };

  const Home=()=> <ScrollView contentContainerStyle={st.home}>
    <View style={st.logo}><Text style={st.logoText}>S</Text></View>
    <Text style={st.brand}>STAYEASE AI</Text>
    <Text style={st.tag}>SMART HOSPITALITY PLATFORM</Text>
    <Text style={st.homeTitle}>Welcome!</Text>
    <Text style={st.muted}>Choose how you would like to access StayEase.</Text>

    <TouchableOpacity style={st.portalCard} onPress={()=>setPortal("guest")}>
      <Text style={st.portalTitle}>♙ Guest Portal</Text>
      <Text style={st.muted}>Online check-in, digital key simulation, room service and request tracking.</Text>
      <Text style={st.action}>Continue as Guest →</Text>
    </TouchableOpacity>

    <TouchableOpacity
      style={[st.portalCard,{backgroundColor:"#FFFCF5",borderColor:"#E8D8B8"}]}
      onPress={()=>{setPortal("admin");setTab("Dashboard");}}
    >
      <Text style={st.portalTitle}>▦ Hotel Admin Portal</Text>
      <Text style={st.muted}>Manage rooms, reservations, housekeeping, requests and maintenance.</Text>
      <Text style={st.action}>Continue as Admin →</Text>
    </TouchableOpacity>

    <Text style={st.tag}>STAYEASE · YOUR STAY, MADE EASIER</Text>
  </ScrollView>;

  const AdminScreen = () => (
    <AdminFeatureScreen
      tab={tab}
      data={{
        rooms,
        ready,
        occupied,
        cleaning,
        pending,
        bookings,
        setTab,
        C,
        st,
        Title,
        Panel,
        Section,
        Badge,
        Btn,
        Field,
        search,
        setSearch,
        filter,
        setFilter,
        filteredRooms,
        updateRoom,
        setAdminRoom,
        adminName,
        setAdminName,
        adminRoom,
        setAdminRoomValue: setAdminRoom,
        adminCheckIn,
        setAdminCheckIn,
        adminCheckOut,
        setAdminCheckOut,
        createReservation,
        adminMessage,
        adminBooking,
        refreshBookings,
        cleaningList,
        priorityRooms,
        serviceRoom,
        setServiceRoom,
        serviceType,
        setServiceType,
        setRequests,
        nextRequestId,
        setNextRequestId,
        setServiceMessage,
        serviceMessage,
        requests,
        updateRequest,
        maintenanceRoom,
        setMaintenanceRoom,
        maintenanceIssue,
        setMaintenanceIssue,
        setMaintenance,
        nextMaintenanceId,
        setNextMaintenanceId,
        setMaintenanceMessage,
        maintenanceMessage,
        maintenance,
      }}
    />
  );

  const GuestScreen = () => (
    <GuestFeatureScreen
      data={{
        requests,
        foundRoom,
        bookingId,
        inputName,
        setGuestMessage,
        setFoundName,
        setFoundRoom,
        setBookingId,
        rooms,
        guestMessage,
        foundName,
        checkedIn,
        Title,
        st,
        Panel,
        Field,
        Btn,
        idNumber,
        setIdNumber,
        idType,
        setIdType,
        idImage,
        setIdImage,
        pickDocument,
        updateRoom,
        setGuests,
        setCheckedInBookings,
        setCheckedIn,
        setKeyActive,
        keyActive,
        guestService,
        setGuestService,
        setRequests,
        nextRequestId,
        setNextRequestId,
        setGuestServiceMessage,
        guestServiceMessage,
        Badge,
        Section,
        setInputName,
      }}
    />
  );



  if(portal==="home") return <AppShell><Home/></AppShell>;

  if(portal==="guest") return <AppShell><View style={st.root}>
    <StatusBar barStyle="dark-content"/>
    <View style={st.header}>
      <View><Text style={st.brand}>STAYEASE</Text><Text style={st.tag}>GUEST PORTAL</Text></View>
      {!MFE && <Btn title="← Home" secondary onPress={()=>setPortal("home")}/>}
    </View>
    <ScrollView contentContainerStyle={st.body}>{GuestScreen()}</ScrollView>
  </View></AppShell>;

  const nav=["Dashboard","Rooms","Guest Check-In","Housekeeping","Requests","Maintenance"];

  return <AppShell><View style={st.adminRoot}>
    <StatusBar barStyle="dark-content"/>
    <ScrollView style={st.sidebar}>
      <Text style={st.brand}>STAYEASE</Text><Text style={st.tag}>HOTEL OPERATIONS</Text>
      {nav.map(n=><TouchableOpacity key={n} style={[st.nav,tab===n&&st.navActive]} onPress={()=>setTab(n)}>
        <Text style={{color:tab===n?C.green:C.text,fontWeight:"800"}}>{n==="Guest Check-In"?"Reservations":n}</Text>
      </TouchableOpacity>)}
      {!MFE && <Btn title="Switch Portal" secondary onPress={()=>setPortal("home")}/>}
    </ScrollView>

    <ScrollView style={{flex:1}} contentContainerStyle={st.body}>
      <Text style={st.tag}>STAYEASE / {tab==="Guest Check-In"?"RESERVATIONS":tab}</Text>
      {AdminScreen()}
    </ScrollView>
  </View></AppShell>;
}

const st=StyleSheet.create({
  root:{flex:1,backgroundColor:C.bg},
  home:{flexGrow:1,alignItems:"center",justifyContent:"center",padding:24,maxWidth:520,alignSelf:"center",width:"100%"},
  logo:{width:58,height:58,borderRadius:18,backgroundColor:C.green,alignItems:"center",justifyContent:"center"},
  logoText:{color:"white",fontSize:32,fontWeight:"900"},
  brand:{fontSize:23,fontWeight:"900",letterSpacing:2,color:C.green,marginTop:10},
  tag:{fontSize:10,letterSpacing:1.5,fontWeight:"800",color:C.goldDark,marginVertical:5},
  homeTitle:{fontSize:27,fontWeight:"900",color:C.text,marginTop:20},
  muted:{color:C.muted,fontSize:14,lineHeight:21,marginVertical:5},
  portalCard:{width:"100%",backgroundColor:C.white,borderWidth:1,borderColor:C.border,borderRadius:18,padding:20,marginTop:15},
  portalTitle:{fontSize:18,fontWeight:"900",color:C.green,marginBottom:8},
  action:{color:C.goldDark,fontWeight:"900",marginTop:10},
  adminRoot:{flex:1,flexDirection:"row",backgroundColor:C.bg},
  sidebar:{flexGrow:0,width:190,backgroundColor:C.white,borderRightWidth:1,borderColor:C.border,padding:14},
  nav:{padding:13,borderRadius:10,marginTop:7},
  navActive:{backgroundColor:C.greenLight},
  body:{padding:20,paddingBottom:45},
  header:{backgroundColor:C.white,padding:18,flexDirection:"row",justifyContent:"space-between",alignItems:"center",borderBottomWidth:1,borderColor:C.border},
  title:{fontSize:29,fontWeight:"900",color:C.green,marginTop:12,marginBottom:8},
  eyebrow:{color:C.goldDark,fontWeight:"900",letterSpacing:1.5},
  stats:{flexDirection:"row",flexWrap:"wrap",gap:10,marginVertical:15},
  stat:{backgroundColor:C.white,borderWidth:1,borderColor:C.border,borderRadius:14,padding:15,minWidth:"45%",flexGrow:1},
  statNum:{fontSize:32,fontWeight:"900",color:C.green,marginTop:7},
  panel:{backgroundColor:C.white,borderWidth:1,borderColor:C.border,borderRadius:15,padding:16,marginVertical:8},
  panelTitle:{fontSize:17,fontWeight:"900",color:C.green,marginBottom:6},
  section:{fontSize:21,fontWeight:"900",color:C.green,marginTop:20,marginBottom:8},
  rowText:{fontSize:16,fontWeight:"800",color:C.text,marginBottom:7},
  badge:{alignSelf:"flex-start",paddingVertical:7,paddingHorizontal:10,borderRadius:8,marginTop:7},
  badgeText:{fontSize:12,fontWeight:"900"},
  btn:{backgroundColor:C.green,borderRadius:10,paddingVertical:13,paddingHorizontal:15,alignItems:"center",marginTop:10,alignSelf:"flex-start"},
  btnSecondary:{backgroundColor:C.goldLight},
  btnText:{color:C.white,fontWeight:"900",fontSize:13},
  field:{marginTop:12},
  label:{fontWeight:"800",color:C.text,fontSize:13,marginBottom:4},
  input:{backgroundColor:C.white,borderWidth:1,borderColor:C.border,borderRadius:10,padding:13,color:C.text,marginTop:5,marginBottom:7},
  wrap:{flexDirection:"row",flexWrap:"wrap",gap:8,marginVertical:9},
  chip:{borderWidth:1,borderColor:C.border,backgroundColor:C.white,padding:10,borderRadius:10},
  chipActive:{backgroundColor:C.goldLight,borderColor:C.gold},
  chipText:{color:C.text,fontWeight:"800",fontSize:12},
  message:{color:C.green,fontWeight:"800",marginTop:12,lineHeight:20}
});
