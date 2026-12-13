
import React from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
} from "react-native";

type Props = {
  tab: string;
  data: any;
};

export function AdminScreen({ tab, data }: Props) {
  const {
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
    muted,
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
    setAdminRoomValue,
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
  } = data;

  if (tab === "Dashboard") return (
    <View>
      <Text style={st.eyebrow}>HOTEL MANAGEMENT / OVERVIEW</Text>
      <Title>Good morning!</Title>
      <Text style={st.muted}>Here's what's happening at your hotel today.</Text>

      <View style={st.stats}>
        {[
          ["Total Rooms", rooms.length],
          ["Available", ready],
          ["Occupied", occupied],
          ["To Clean", cleaning],
        ].map(([label, value]: any) => (
          <View style={st.stat} key={String(label)}>
            <Text style={st.muted}>{label}</Text>
            <Text style={st.statNum}>{value}</Text>
          </View>
        ))}
      </View>

      <Panel>
        <Text style={st.panelTitle}>Operations summary</Text>
        <Text style={st.muted}>
          {pending} service requests need attention and {cleaning} rooms await housekeeping.
        </Text>
        <Text style={st.muted}>{bookings.length} reservations currently loaded.</Text>
      </Panel>

      <Section>Quick Actions</Section>
      <View style={st.wrap}>
        {["Reservations", "Rooms", "Housekeeping", "Requests", "Maintenance"].map(x => (
          <TouchableOpacity
            style={st.chip}
            key={x}
            onPress={() => setTab(x === "Reservations" ? "Guest Check-In" : x)}
          >
            <Text style={st.chipText}>{x}</Text>
          </TouchableOpacity>
        ))}
      </View>

      <Section>Room Overview</Section>
      {rooms.slice(0, 5).map((r: any) => (
        <Panel key={r.room}>
          <Text style={st.rowText}>Room {r.room} · {r.type}</Text>
          <Badge status={r.status} />
        </Panel>
      ))}
    </View>
  );

  if (tab === "Rooms") return (
    <View>
      <Title>Room Management</Title>
      <Text style={st.muted}>Monitor room availability and occupancy.</Text>
      <TextInput
        style={st.input}
        placeholder="Search room number or type"
        value={search}
        onChangeText={setSearch}
      />

      <View style={st.wrap}>
        {["All", "Available", "Occupied", "Cleaning"].map(x => (
          <TouchableOpacity key={x} style={st.chip} onPress={() => setFilter(x)}>
            <Text style={st.chipText}>{x}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {filteredRooms.map((r: any) => (
        <Panel key={r.room}>
          <Text style={st.panelTitle}>Room {r.room}</Text>
          <Text style={st.muted}>{r.type} {r.guest ? `· Guest ${r.guest}` : ""}</Text>
          <Badge status={r.status} />
          <View style={st.wrap}>
            {r.status === "Cleaning" && <Btn title="Mark Ready" onPress={() => updateRoom(r.room, "Ready")} />}
            {r.status === "Ready" && <Btn title="Create Reservation" onPress={() => { setAdminRoom(r.room); setTab("Guest Check-In"); }} />}
            {r.status === "Occupied" && <Btn title="Check-Out" onPress={() => updateRoom(r.room, "Cleaning")} />}
          </View>
        </Panel>
      ))}
    </View>
  );

  if (tab === "Guest Check-In") return (
    <View>
      <Title>Create Reservation</Title>
      <Text style={st.muted}>Register a guest reservation. The booking is stored in Neon PostgreSQL.</Text>

      <Panel>
        <Text style={st.panelTitle}>Reservation Details</Text>
        <Field label="Guest Full Name" value={adminName} onChangeText={setAdminName} placeholder="Enter guest name" />
        <Field label="Room Number" value={adminRoom} onChangeText={setAdminRoomValue} placeholder="Available room number" numeric />
        <Field label="Check-in Date (YYYY-MM-DD)" value={adminCheckIn} onChangeText={setAdminCheckIn} placeholder="2026-12-12" />
        <Field label="Check-out Date (YYYY-MM-DD)" value={adminCheckOut} onChangeText={setAdminCheckOut} placeholder="2026-12-13" />
        <Btn title="Create Reservation" onPress={createReservation} />
        {!!adminMessage && <Text style={st.message}>{adminMessage}</Text>}
        {!!adminBooking && <Text style={st.panelTitle}>Latest Booking Reference: {adminBooking}</Text>}
      </Panel>

      <Section>Current Reservations</Section>
      {bookings.map((b: any) => (
        <Panel key={b.id}>
          <Text style={st.panelTitle}>{b.guest_name}</Text>
          <Text style={st.muted}>Room {b.room_number} · {b.booking_reference}</Text>
          <Text style={st.muted}>{b.check_in} → {b.check_out}</Text>
          <Badge status={b.status} />
        </Panel>
      ))}
      <Btn title="Refresh Reservations" secondary onPress={refreshBookings} />
    </View>
  );

  if (tab === "Housekeeping") return (
    <View>
      <Title>Housekeeping</Title>
      <Text style={st.muted}>Incoming arrival rooms are prioritized automatically.</Text>
      <Panel><Text style={st.panelTitle}>{cleaningList.length} rooms awaiting cleaning</Text></Panel>
      {cleaningList.map((r: any) => (
        <Panel key={r.room}>
          <Text style={st.panelTitle}>Room {r.room}</Text>
          <Text style={st.muted}>{r.type}</Text>
          {priorityRooms.includes(r.room) && (
            <Text style={{ color: C.orange, fontWeight: "900" }}>★ PRIORITY — Incoming Guest</Text>
          )}
          <Badge status="Cleaning" />
          <Btn title="Mark Cleaning Completed ✓" onPress={() => updateRoom(r.room, "Ready")} />
        </Panel>
      ))}
    </View>
  );

  if (tab === "Requests") return (
    <View>
      <Title>Service Requests</Title>
      <Panel>
        <Text style={st.panelTitle}>Create New Request</Text>
        <Field label="Room Number" value={serviceRoom} onChangeText={setServiceRoom} placeholder="Room number" numeric />
        <Text style={st.label}>Service</Text>
        <View style={st.wrap}>
          {["Food", "Water", "Towels", "Maintenance"].map(x => (
            <TouchableOpacity
              style={[st.chip, serviceType === x && st.chipActive]}
              key={x}
              onPress={() => setServiceType(x)}
            >
              <Text style={st.chipText}>{x}</Text>
            </TouchableOpacity>
          ))}
        </View>
        <Btn title="Submit Request" onPress={() => {
          if (!rooms.some((r: any) => r.room === serviceRoom.trim())) {
            setServiceMessage("Enter a valid room number.");
            return;
          }
          setRequests((p: any[]) => [...p, {
            id: nextRequestId,
            room: serviceRoom.trim(),
            service: serviceType,
            status: "Pending",
            time: "Just now",
          }]);
          setNextRequestId((x: number) => x + 1);
          setServiceRoom("");
          setServiceMessage("Request submitted successfully!");
        }} />
        {!!serviceMessage && <Text style={st.message}>{serviceMessage}</Text>}
      </Panel>

      {requests.map((r: any) => (
        <Panel key={r.id}>
          <Text style={st.panelTitle}>{r.service} · Room {r.room}</Text>
          <Text style={st.muted}>{r.time}</Text>
          <Badge status={r.status} />
          <View style={st.wrap}>
            {(["Pending", "In Progress", "Completed"] as const).map(s => (
              <Btn key={s} title={s} onPress={() => updateRequest(r.id, s)} />
            ))}
          </View>
        </Panel>
      ))}
    </View>
  );

  return (
    <View>
      <Title>Maintenance</Title>
      <Panel>
        <Text style={st.panelTitle}>Report an Issue</Text>
        <Field label="Room Number" value={maintenanceRoom} onChangeText={setMaintenanceRoom} placeholder="Room number" numeric />
        <Field label="Issue Description" value={maintenanceIssue} onChangeText={setMaintenanceIssue} placeholder="AC not working" />
        <Btn title="Submit Maintenance Request" onPress={() => {
          if (!rooms.some((r: any) => r.room === maintenanceRoom.trim()) || !maintenanceIssue.trim()) {
            setMaintenanceMessage("Enter a valid room and issue description.");
            return;
          }
          setMaintenance((p: any[]) => [...p, {
            id: nextMaintenanceId,
            room: maintenanceRoom.trim(),
            issue: maintenanceIssue.trim(),
            status: "Pending",
          }]);
          setNextMaintenanceId((x: number) => x + 1);
          setMaintenanceRoom("");
          setMaintenanceIssue("");
          setMaintenanceMessage("Issue reported successfully.");
        }} />
        {!!maintenanceMessage && <Text style={st.message}>{maintenanceMessage}</Text>}
      </Panel>

      <Section>Maintenance Tasks</Section>
      {maintenance.map((m: any) => (
        <Panel key={m.id}>
          <Text style={st.panelTitle}>Room {m.room}</Text>
          <Text style={st.muted}>{m.issue}</Text>
          <Badge status={m.status} />
          <View style={st.wrap}>
            {(["Pending", "In Progress", "Completed"] as const).map(s => (
              <Btn key={s} title={s} onPress={() =>
                setMaintenance((p: any[]) => p.map(x => x.id === m.id ? { ...x, status: s } : x))
              } />
            ))}
          </View>
        </Panel>
      ))}
    </View>
  );
}
