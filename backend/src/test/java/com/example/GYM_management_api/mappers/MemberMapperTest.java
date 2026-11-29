package com.example.GYM_management_api.mappers;

import com.example.GYM_management_api.dtos.MemberDto;
import com.example.GYM_management_api.entities.Member;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

@DisplayName("Kiểm thử MemberMapper - ánh xạ đầy đủ gender, address, healthNote")
class MemberMapperTest {

    private final MemberMapper mapper = new MemberMapper(new MemberSubscriptionMapper());

    @Test
    @DisplayName("Ánh xạ 2 chiều toEntity -> updateEntityFromDto -> toDto giữ nguyên gender, address, healthNote")
    void mapMemberProfileFieldsRoundTrip() {
        MemberDto createReq = MemberDto.builder()
                .name("Nguyễn Văn A")
                .phone("0901234567")
                .gender("Nam")
                .address("123 Nguyễn Huệ, TP.HCM")
                .healthNotes("Đau nhẹ khớp gối")
                .build();

        Member entity = mapper.toEntity(createReq, "M0001");
        assertThat(entity.getGender()).isEqualTo("Nam");
        assertThat(entity.getAddress()).isEqualTo("123 Nguyễn Huệ, TP.HCM");
        assertThat(entity.getHealthNote()).isEqualTo("Đau nhẹ khớp gối");

        MemberDto afterCreate = mapper.toDto(entity);
        assertThat(afterCreate.getGender()).isEqualTo("Nam");
        assertThat(afterCreate.getAddress()).isEqualTo("123 Nguyễn Huệ, TP.HCM");
        assertThat(afterCreate.getHealthNotes()).isEqualTo("Đau nhẹ khớp gối");
        assertThat(afterCreate.getHealthNote()).isEqualTo("Đau nhẹ khớp gối");

        MemberDto updateReq = MemberDto.builder()
                .gender("Khác")
                .address("456 Lê Lợi, Hà Nội")
                .healthNotes("Đã hồi phục hoàn toàn")
                .build();

        mapper.updateEntityFromDto(updateReq, entity);
        assertThat(entity.getGender()).isEqualTo("Khác");
        assertThat(entity.getAddress()).isEqualTo("456 Lê Lợi, Hà Nội");
        assertThat(entity.getHealthNote()).isEqualTo("Đã hồi phục hoàn toàn");
    }
}
