
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
} from "react-native";
import { API_URL } from "../../shared/api/client";

type Props = {
  data: any;
};

export function GuestScreen({ data }: Props) {
  const {
    requests,
    foundRoom,
    bookingId,
    inputName,
    setGuestMessage: updateGuestMessage,
    setFoundName: updateFoundName,
    setFoundRoom: updateFoundRoom,
    setBookingId: updateBookingId,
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
    setIdType: updateIdType,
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
  } = data;

  const myRequests = requests.filter(
    (r: any) => r.room === foundRoom
  );

  const findMyBooking = async () => {
    if (!bookingId.trim() || !inputName.trim()) {
      updateGuestMessage(
        "Enter your booking reference and full name."
      );
      return;
    }

    try {
      const response = await fetch(
        `${API_URL}/bookings/${encodeURIComponent(
          bookingId.trim()
        )}?name=${encodeURIComponent(inputName.trim())}`
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        updateFoundName("");
        updateFoundRoom("");
        updateGuestMessage(
          result.message ||
            "Booking not found. Verify your reference and name."
        );
        return;
      }

      const b = result.data;
      const roomNumber = String(b.room_number);

      const room = rooms.find(
        (x: any) => x.room === roomNumber
      );

      if (!room) {
        updateGuestMessage(
          "The assigned room was not found."
        );
        updateFoundName("");
        updateFoundRoom("");
        return;
      }

      if (room.status !== "Ready") {
        updateGuestMessage(
          "Assigned room is not ready or available."
        );
        updateFoundName("");
        updateFoundRoom("");
        return;
      }

      updateFoundName(b.guest_name);
      updateFoundRoom(roomNumber);
      updateBookingId(b.booking_reference);
      updateGuestMessage("Reservation found!");
    } catch (error) {
      console.error("Booking lookup failed", error);
      updateGuestMessage(
        "Could not connect to booking server."
      );
    }
  };

  return (
    <View>
      <Text style={st.eyebrow}>WELCOME TO STAYEASE</Text>

      <Title>Your stay, made easier.</Title>

      <Text style={st.muted}>
        Check in and request services from your phone.
      </Text>

      {!checkedIn ? (
        <Panel>
          <Text style={st.panelTitle}>
            Online Guest Check-In
          </Text>

          <Field
            label="Booking Reference"
            value={bookingId}
            onChangeText={updateBookingId}
            placeholder="Enter your booking reference"
          />

          <Field
            label="Full Name"
            value={inputName}
            onChangeText={setInputName}
            placeholder="Enter your full name"
          />

          <Btn
            title="Find My Booking"
            onPress={findMyBooking}
          />

          {!!guestMessage && (
            <Text style={st.message}>
              {guestMessage}
            </Text>
          )}

          {!!foundName && (
            <View>
              <Text style={st.panelTitle}>
                Reservation Found
              </Text>

              <Text style={st.muted}>
                {foundName} · Room {foundRoom} · {bookingId}
              </Text>

              <Field
                label="Identity Document Number"
                value={idNumber}
                onChangeText={setIdNumber}
                placeholder="Enter document number"
              />

              <Text style={st.label}>
                Document Type
              </Text>

              <View style={st.wrap}>
                {[
                  "Passport",
                  "Driving License",
                  "National ID",
                ].map((x: string) => (
                  <TouchableOpacity
                    key={x}
                    style={[
                      st.chip,
                      idType === x && st.chipActive,
                    ]}
                    onPress={() => updateIdType(x)}
                  >
                    <Text style={st.chipText}>
                      {x}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>

              <Btn
                title={
                  idImage
                    ? "ID Image Selected ✓"
                    : "Choose ID Document Image"
                }
                secondary
                onPress={pickDocument}
              />

              {idImage && (
                <Image
                  source={{ uri: idImage }}
                  style={{
                    width: "100%",
                    height: 170,
                    marginTop: 12,
                  }}
                  resizeMode="contain"
                />
              )}

              <Btn
                title="Confirm My Check-In ✓"
                onPress={async () => {
                  const r = rooms.find(
                    (x: any) => x.room === foundRoom
                  );

                  if (!idNumber.trim() || !idImage) {
                    updateGuestMessage(
                      "Please provide document number and image."
                    );
                    return;
                  }

                  if (!r || r.status !== "Ready") {
                    updateGuestMessage(
                      "Room is no longer available."
                    );
                    return;
                  }

                  const success = await updateRoom(
                    foundRoom,
                    "Occupied",
                    foundName
                  );

                  if (!success) {
                    updateGuestMessage(
                      "Check-in failed. Please try again."
                    );
                    return;
                  }

                  setGuests((p: any[]) => [
                    ...p,
                    {
                      name: foundName,
                      room: foundRoom,
                      booking: bookingId,
                    },
                  ]);

                  setCheckedInBookings((p: string[]) =>
                    p.includes(bookingId)
                      ? p
                      : [...p, bookingId]
                  );

                  setCheckedIn(true);
                  setKeyActive(true);
                  updateGuestMessage("");
                }}
              />
            </View>
          )}
        </Panel>
      ) : (
        <View>
          <Panel>
            <Text style={st.panelTitle}>
              Welcome, {foundName}!
            </Text>

            <Text style={st.muted}>
              Check-in confirmed · Room {foundRoom}
            </Text>
          </Panel>

          <Panel>
            <Text style={st.panelTitle}>
              Digital Room Key
            </Text>

            <Badge
              status={keyActive ? "Ready" : "Pending"}
            />

            <Text style={st.muted}>
              Demo key only; it does not unlock a physical door.
            </Text>
          </Panel>

          <Panel>
            <Text style={st.panelTitle}>
              Request a Service
            </Text>

            <View style={st.wrap}>
              {[
                "Towels",
                "Water",
                "Food",
                "Pillows",
              ].map((x: string) => (
                <TouchableOpacity
                  key={x}
                  style={[
                    st.chip,
                    guestService === x && st.chipActive,
                  ]}
                  onPress={() => setGuestService(x)}
                >
                  <Text style={st.chipText}>
                    {x}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            <Btn
              title="Submit Service Request"
              onPress={() => {
                setRequests((p: any[]) => [
                  ...p,
                  {
                    id: nextRequestId,
                    room: foundRoom,
                    service: guestService,
                    status: "Pending",
                    time: "Just now",
                  },
                ]);

                setNextRequestId(
                  (x: number) => x + 1
                );

                setGuestServiceMessage(
                  `${guestService} request submitted successfully!`
                );
              }}
            />

            {!!guestServiceMessage && (
              <Text style={st.message}>
                {guestServiceMessage}
              </Text>
            )}
          </Panel>

          <Section>My Service Requests</Section>

          {myRequests.map((r: any) => (
            <Panel key={r.id}>
              <Text style={st.panelTitle}>
                {r.service}
              </Text>

              <Badge status={r.status} />
            </Panel>
          ))}

          <Btn
            title="Finish Guest Session"
            secondary
            onPress={() => {
              setCheckedIn(false);
              setKeyActive(false);
              updateBookingId("");
              setInputName("");
              updateFoundName("");
              updateFoundRoom("");
              updateGuestMessage("");
              setIdNumber("");
              setIdImage(null);
              updateIdType("Passport");
              setGuestServiceMessage("");
            }}
          />
        </View>
      )}
    </View>
  );
}
