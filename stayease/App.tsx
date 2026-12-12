
import React, { useEffect, useMemo, useState } from "react";
import {
  View, Text, ScrollView, TouchableOpacity, TextInput, StyleSheet,
  StatusBar, Image, Alert
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as ImagePicker from "expo-image-picker";

const API_URL = "https://fluffy-halibut-7vrq64vwjvxq3pp5-4000.app.github.dev/api";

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

export default function App() {
  const [portal,setPortal] = useState<"home"|"admin"|"guest">("home");
  const [tab,setTab] = useState("Dashboard");

  const [rooms,setRooms] = useState<Room[]>(initialRooms);
  const [bookings,setBookings] = useState<Booking[]>([]);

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

  const AdminScreen=()=> {
    if(tab==="Dashboard") return <View>
      <Text style={st.eyebrow}>HOTEL MANAGEMENT / OVERVIEW</Text>
      <Title>Good morning!</Title>
      <Text style={st.muted}>Here's what's happening at your hotel today.</Text>

      <View style={st.stats}>
        {[
          ["Total Rooms",rooms.length],
          ["Available",ready],
          ["Occupied",occupied],
          ["To Clean",cleaning]
        ].map(([l,v])=>
          <View style={st.stat} key={String(l)}>
            <Text style={st.muted}>{l}</Text>
            <Text style={st.statNum}>{v}</Text>
          </View>
        )}
      </View>

      <Panel>
        <Text style={st.panelTitle}>Operations summary</Text>
        <Text style={st.muted}>{pending} service requests need attention and {cleaning} rooms await housekeeping.</Text>
        <Text style={st.muted}>{bookings.length} reservations currently loaded.</Text>
      </Panel>

      <Section>Quick Actions</Section>
      <View style={st.wrap}>
        {["Reservations","Rooms","Housekeeping","Requests","Maintenance"].map(x=>
          <TouchableOpacity style={st.chip} key={x} onPress={()=>setTab(x==="Reservations"?"Guest Check-In":x)}>
            <Text style={st.chipText}>{x}</Text>
          </TouchableOpacity>
        )}
      </View>

      <Section>Room Overview</Section>
      {rooms.slice(0,5).map(r=>
        <Panel key={r.room}>
          <Text style={st.rowText}>Room {r.room} · {r.type}</Text>
          <Badge status={r.status}/>
        </Panel>
      )}
    </View>;

    if(tab==="Rooms") return <View>
      <Title>Room Management</Title>
      <Text style={st.muted}>Monitor room availability and occupancy.</Text>
      <TextInput style={st.input} placeholder="Search room number or type" value={search} onChangeText={setSearch}/>

      <View style={st.wrap}>
        {["All","Available","Occupied","Cleaning"].map(x=>
          <TouchableOpacity key={x} style={st.chip} onPress={()=>setFilter(x)}>
            <Text style={st.chipText}>{x}</Text>
          </TouchableOpacity>
        )}
      </View>

      {filteredRooms.map(r=>
        <Panel key={r.room}>
          <Text style={st.panelTitle}>Room {r.room}</Text>
          <Text style={st.muted}>{r.type} {r.guest?`· Guest ${r.guest}`:""}</Text>
          <Badge status={r.status}/>

          <View style={st.wrap}>
            {r.status==="Cleaning"&&<Btn title="Mark Ready" onPress={()=>updateRoom(r.room,"Ready")}/>}
            {r.status==="Ready"&&<Btn title="Create Reservation" onPress={()=>{setAdminRoom(r.room);setTab("Guest Check-In");}}/>}
            {r.status==="Occupied"&&<Btn title="Check-Out" onPress={()=>updateRoom(r.room,"Cleaning")}/>}
          </View>
        </Panel>
      )}
    </View>;

    if(tab==="Guest Check-In") return <View>
      <Title>Create Reservation</Title>
      <Text style={st.muted}>Register a guest reservation. The booking is stored in Neon PostgreSQL.</Text>

      <Panel>
        <Text style={st.panelTitle}>Reservation Details</Text>

        <Field label="Guest Full Name" value={adminName} onChangeText={setAdminName} placeholder="Enter guest name"/>
        <Field label="Room Number" value={adminRoom} onChangeText={setAdminRoom} placeholder="Available room number" numeric/>
        <Field label="Check-in Date (YYYY-MM-DD)" value={adminCheckIn} onChangeText={setAdminCheckIn} placeholder="2026-12-12"/>
        <Field label="Check-out Date (YYYY-MM-DD)" value={adminCheckOut} onChangeText={setAdminCheckOut} placeholder="2026-12-13"/>

        <Btn title="Create Reservation" onPress={createReservation}/>

        {!!adminMessage&&<Text style={st.message}>{adminMessage}</Text>}
        {!!adminBooking&&<Text style={st.panelTitle}>Latest Booking Reference: {adminBooking}</Text>}
      </Panel>

      <Section>Current Reservations</Section>

      {bookings.map(b=>
        <Panel key={b.id}>
          <Text style={st.panelTitle}>{b.guest_name}</Text>
          <Text style={st.muted}>Room {b.room_number} · {b.booking_reference}</Text>
          <Text style={st.muted}>{b.check_in} → {b.check_out}</Text>
          <Badge status={b.status}/>
        </Panel>
      )}

      <Btn title="Refresh Reservations" secondary onPress={refreshBookings}/>
    </View>;

    if(tab==="Housekeeping") return <View>
      <Title>Housekeeping</Title>
      <Text style={st.muted}>Incoming arrival rooms are prioritized automatically.</Text>
      <Panel><Text style={st.panelTitle}>{cleaningList.length} rooms awaiting cleaning</Text></Panel>

      {cleaningList.map(r=>
        <Panel key={r.room}>
          <Text style={st.panelTitle}>Room {r.room}</Text>
          <Text style={st.muted}>{r.type}</Text>
          {priorityRooms.includes(r.room)&&<Text style={{color:C.orange,fontWeight:"900"}}>★ PRIORITY — Incoming Guest</Text>}
          <Badge status="Cleaning"/>
          <Btn title="Mark Cleaning Completed ✓" onPress={()=>updateRoom(r.room,"Ready")}/>
        </Panel>
      )}
    </View>;

    if(tab==="Requests") return <View>
      <Title>Service Requests</Title>
      <Panel>
        <Text style={st.panelTitle}>Create New Request</Text>
        <Field label="Room Number" value={serviceRoom} onChangeText={setServiceRoom} placeholder="Room number" numeric/>
        <Text style={st.label}>Service</Text>
        <View style={st.wrap}>
          {["Food","Water","Towels","Maintenance"].map(x=>
            <TouchableOpacity style={[st.chip,serviceType===x&&st.chipActive]} key={x} onPress={()=>setServiceType(x)}>
              <Text style={st.chipText}>{x}</Text>
            </TouchableOpacity>
          )}
        </View>

        <Btn title="Submit Request" onPress={()=>{
          if(!rooms.some(r=>r.room===serviceRoom.trim())) {
            setServiceMessage("Enter a valid room number.");return;
          }
          setRequests(p=>[...p,{id:nextRequestId,room:serviceRoom.trim(),service:serviceType,status:"Pending",time:"Just now"}]);
          setNextRequestId(x=>x+1);setServiceRoom("");setServiceMessage("Request submitted successfully!");
        }}/>
        {!!serviceMessage&&<Text style={st.message}>{serviceMessage}</Text>}
      </Panel>

      {requests.map(r=>
        <Panel key={r.id}>
          <Text style={st.panelTitle}>{r.service} · Room {r.room}</Text>
          <Text style={st.muted}>{r.time}</Text><Badge status={r.status}/>
          <View style={st.wrap}>
            {(["Pending","In Progress","Completed"] as const).map(s=><Btn key={s} title={s} onPress={()=>updateRequest(r.id,s)}/>)}
          </View>
        </Panel>
      )}
    </View>;

    return <View>
      <Title>Maintenance</Title>
      <Panel>
        <Text style={st.panelTitle}>Report an Issue</Text>
        <Field label="Room Number" value={maintenanceRoom} onChangeText={setMaintenanceRoom} placeholder="Room number" numeric/>
        <Field label="Issue Description" value={maintenanceIssue} onChangeText={setMaintenanceIssue} placeholder="AC not working"/>

        <Btn title="Submit Maintenance Request" onPress={()=>{
          if(!rooms.some(r=>r.room===maintenanceRoom.trim())||!maintenanceIssue.trim()) {
            setMaintenanceMessage("Enter a valid room and issue description.");return;
          }
          setMaintenance(p=>[...p,{id:nextMaintenanceId,room:maintenanceRoom.trim(),issue:maintenanceIssue.trim(),status:"Pending"}]);
          setNextMaintenanceId(x=>x+1);setMaintenanceRoom("");setMaintenanceIssue("");setMaintenanceMessage("Issue reported successfully.");
        }}/>
        {!!maintenanceMessage&&<Text style={st.message}>{maintenanceMessage}</Text>}
      </Panel>

      <Section>Maintenance Tasks</Section>
      {maintenance.map(m=>
        <Panel key={m.id}>
          <Text style={st.panelTitle}>Room {m.room}</Text>
          <Text style={st.muted}>{m.issue}</Text><Badge status={m.status}/>
          <View style={st.wrap}>
            {(["Pending","In Progress","Completed"] as const).map(s=>
              <Btn key={s} title={s} onPress={()=>setMaintenance(p=>p.map(x=>x.id===m.id?{...x,status:s}:x))}/>
            )}
          </View>
        </Panel>
      )}
    </View>;
  };

  const GuestScreen=()=> {
    const myRequests=requests.filter(r=>r.room===foundRoom);

    const findMyBooking=async()=>{
      if(!bookingId.trim()||!inputName.trim()) {
        setGuestMessage("Enter your booking reference and full name.");
        return;
      }

      try {
        const response=await fetch(
          `${API_URL}/bookings/${encodeURIComponent(bookingId.trim())}?name=${encodeURIComponent(inputName.trim())}`
        );
        const result=await response.json();

        if(!response.ok||!result.success) {
          setFoundName("");setFoundRoom("");
          setGuestMessage(result.message||"Booking not found. Verify your reference and name.");
          return;
        }

        const b=result.data;
        const roomNumber=String(b.room_number);
        const room=rooms.find(x=>x.room===roomNumber);

        if(!room) {
          setGuestMessage("The assigned room was not found.");
          setFoundName("");setFoundRoom("");return;
        }

        if(room.status!=="Ready") {
          setGuestMessage("Assigned room is not ready or available.");
          setFoundName("");setFoundRoom("");return;
        }

        setFoundName(b.guest_name);
        setFoundRoom(roomNumber);
        setBookingId(b.booking_reference);
        setGuestMessage("Reservation found!");
      } catch(error) {
        console.error("Booking lookup failed",error);
        setGuestMessage("Could not connect to booking server.");
      }
    };

    return <View>
      <Text style={st.eyebrow}>WELCOME TO STAYEASE</Text>
      <Title>Your stay, made easier.</Title>
      <Text style={st.muted}>Check in and request services from your phone.</Text>

      {!checkedIn?
        <Panel>
          <Text style={st.panelTitle}>Online Guest Check-In</Text>
          <Field label="Booking Reference" value={bookingId} onChangeText={setBookingId} placeholder="Enter your booking reference"/>
          <Field label="Full Name" value={inputName} onChangeText={setInputName} placeholder="Enter your full name"/>
          <Btn title="Find My Booking" onPress={findMyBooking}/>

          {!!guestMessage&&<Text style={st.message}>{guestMessage}</Text>}

          {!!foundName&&
            <View>
              <Text style={st.panelTitle}>Reservation Found</Text>
              <Text style={st.muted}>{foundName} · Room {foundRoom} · {bookingId}</Text>

              <Field label="Identity Document Number" value={idNumber} onChangeText={setIdNumber} placeholder="Enter document number"/>
              <Text style={st.label}>Document Type</Text>

              <View style={st.wrap}>
                {["Passport","Driving License","National ID"].map(x=>
                  <TouchableOpacity key={x} style={[st.chip,idType===x&&st.chipActive]} onPress={()=>setIdType(x)}>
                    <Text style={st.chipText}>{x}</Text>
                  </TouchableOpacity>
                )}
              </View>

              <Btn title={idImage?"ID Image Selected ✓":"Choose ID Document Image"} secondary onPress={pickDocument}/>

              {idImage&&<Image source={{uri:idImage}} style={{width:"100%",height:170,marginTop:12}} resizeMode="contain"/>}

              <Btn title="Confirm My Check-In ✓" onPress={async()=>{
                const r=rooms.find(x=>x.room===foundRoom);

                if(!idNumber.trim()||!idImage) {
                  setGuestMessage("Please provide document number and image.");return;
                }

                if(!r||r.status!=="Ready") {
                  setGuestMessage("Room is no longer available.");return;
                }

                const success=await updateRoom(foundRoom,"Occupied",foundName);
                if(!success) {
                  setGuestMessage("Check-in failed. Please try again.");return;
                }

                setGuests(p=>[...p,{name:foundName,room:foundRoom,booking:bookingId}]);
                setCheckedInBookings(p=>p.includes(bookingId)?p:[...p,bookingId]);
                setCheckedIn(true);setKeyActive(true);setGuestMessage("");
              }}/>
            </View>
          }
        </Panel>
        :
        <View>
          <Panel>
            <Text style={st.panelTitle}>Welcome, {foundName}!</Text>
            <Text style={st.muted}>Check-in confirmed · Room {foundRoom}</Text>
          </Panel>

          <Panel>
            <Text style={st.panelTitle}>Digital Room Key</Text>
            <Badge status={keyActive?"Ready":"Pending"}/>
            <Text style={st.muted}>Demo key only; it does not unlock a physical door.</Text>
          </Panel>

          <Panel>
            <Text style={st.panelTitle}>Request a Service</Text>
            <View style={st.wrap}>
              {["Towels","Water","Food","Pillows"].map(x=>
                <TouchableOpacity key={x} style={[st.chip,guestService===x&&st.chipActive]} onPress={()=>setGuestService(x)}>
                  <Text style={st.chipText}>{x}</Text>
                </TouchableOpacity>
              )}
            </View>

            <Btn title="Submit Service Request" onPress={()=>{
              setRequests(p=>[...p,{id:nextRequestId,room:foundRoom,service:guestService,status:"Pending",time:"Just now"}]);
              setNextRequestId(x=>x+1);
              setGuestServiceMessage(`${guestService} request submitted successfully!`);
            }}/>

            {!!guestServiceMessage&&<Text style={st.message}>{guestServiceMessage}</Text>}
          </Panel>

          <Section>My Service Requests</Section>
          {myRequests.map(r=><Panel key={r.id}><Text style={st.panelTitle}>{r.service}</Text><Badge status={r.status}/></Panel>)}

          <Btn title="Finish Guest Session" secondary onPress={()=>{
            setCheckedIn(false);setKeyActive(false);setBookingId("");setInputName("");
            setFoundName("");setFoundRoom("");setGuestMessage("");setIdNumber("");
            setIdImage(null);setIdType("Passport");setGuestServiceMessage("");
          }}/>
        </View>
      }
    </View>;
  };

  if(portal==="home") return <View style={st.root}><StatusBar barStyle="dark-content"/>{Home()}</View>;

  if(portal==="guest") return <View style={st.root}>
    <StatusBar barStyle="dark-content"/>
    <View style={st.header}>
      <View><Text style={st.brand}>STAYEASE</Text><Text style={st.tag}>GUEST PORTAL</Text></View>
      <Btn title="← Home" secondary onPress={()=>setPortal("home")}/>
    </View>
    <ScrollView contentContainerStyle={st.body}>{GuestScreen()}</ScrollView>
  </View>;

  const nav=["Dashboard","Rooms","Guest Check-In","Housekeeping","Requests","Maintenance"];

  return <View style={st.adminRoot}>
    <StatusBar barStyle="dark-content"/>
    <ScrollView style={st.sidebar}>
      <Text style={st.brand}>STAYEASE</Text><Text style={st.tag}>HOTEL OPERATIONS</Text>
      {nav.map(n=><TouchableOpacity key={n} style={[st.nav,tab===n&&st.navActive]} onPress={()=>setTab(n)}>
        <Text style={{color:tab===n?C.green:C.text,fontWeight:"800"}}>{n==="Guest Check-In"?"Reservations":n}</Text>
      </TouchableOpacity>)}
      <Btn title="Switch Portal" secondary onPress={()=>setPortal("home")}/>
    </ScrollView>

    <ScrollView style={{flex:1}} contentContainerStyle={st.body}>
      <Text style={st.tag}>STAYEASE / {tab==="Guest Check-In"?"RESERVATIONS":tab}</Text>
      {AdminScreen()}
    </ScrollView>
  </View>;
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
